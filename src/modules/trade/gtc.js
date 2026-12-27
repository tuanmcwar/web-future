import { randomUUID } from "node:crypto";
import { quantize } from "./real-api.js";
import { target } from "./model.js";

const terminal = new Set([
  "FILLED",
  "CANCELED",
  "EXPIRED",
  "EXPIRED_IN_MATCH",
  "REJECTED",
]);
const idFor = (k) =>
  "fw-" + k + "-" + randomUUID().replaceAll("-", "").slice(0, 26);
const qtyText = (n) => n.toFixed(12).replace(/\.?0+$/, "");

// Durable entry intents are independent of Telegram. Never resubmit an entry on recovery.
export function gtcQueue(store, record) {
  const { db, userId } = store;
  const list = db.prepare(
    "SELECT body FROM trading_watch WHERE user_id=? AND account=? AND id LIKE 'fw-e-%' ORDER BY rowid",
  );
  const write = db.prepare(
    "INSERT INTO trading_watch(id,user_id,account,body) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body",
  );
  const del = db.prepare(
    "DELETE FROM trading_watch WHERE id=? AND user_id=? AND account=?",
  );
  const pending = (g) =>
    list.all(userId, g.account).map((r) => JSON.parse(r.body));
  const save = async (g, j) => {
    write.run(j.id, userId, g.account, JSON.stringify(j));
    await store.flush?.();
  };
  const remove = async (g, j) => {
    del.run(j.id, userId, g.account);
    await store.flush?.();
  };
  const emit = (g, e) => {
    try {
      record(g, e);
    } catch {
      console.warn("Không lưu được thông báo GTC.");
    }
  };
  function stage(j, k, entry, qty) {
    const triggerPrice = quantize(
      target(entry, j.side, k, j[k + "Pct"], false).price,
      j.tick,
      true,
    );
    if (!target(entry, j.side, k, +triggerPrice, true).valid)
      throw Error("Mức bảo vệ không hợp lệ.");
    const market = j[k + "Type"] === "Market";
    return { k, market, entry, qty, id: idFor(k), triggerPrice };
  }
  async function completeLeg(g, j, leg, recover) {
    const { k, market, entry, qty, id, triggerPrice } = leg;
    const result = recover
      ? await g.call("v1/algoOrder", { clientAlgoId: id })
      : await g.call(
          "v1/algoOrder",
          {
            symbol: j.symbol,
            algoType: "CONDITIONAL",
            type:
              (k === "sl" ? "STOP" : "TAKE_PROFIT") + (market ? "_MARKET" : ""),
            side: j.side === "LONG" ? "SELL" : "BUY",
            workingType: "MARK_PRICE",
            triggerPrice,
            clientAlgoId: id,
            ...(market
              ? { closePosition: "true" }
              : {
                  reduceOnly: "true",
                  price: triggerPrice,
                  timeInForce: "GTC",
                  quantity: qtyText(qty),
                }),
          },
          "POST",
        );
    if (!result?.algoId || result.algoStatus !== "NEW")
      throw Error("Chưa xác nhận " + k.toUpperCase() + ".");
    j.covered[k] = market
      ? +j.quantity
      : Number((j.covered[k] + qty).toFixed(12));
    j.inflight = null;
    emit(g, {
      kind: "watch",
      leg: k,
      id,
      symbol: j.symbol,
      side: j.side,
      entry,
    });
    await save(g, j);
  }
  async function reconcile(g, j, order) {
    const done = terminal.has(order.status);
    const qty = +order.executedQty;
    const entry = +order.avgPrice;
    if (
      (order.clientOrderId && order.clientOrderId !== j.id) ||
      (order.symbol && order.symbol !== j.symbol) ||
      (order.side && order.side !== (j.side === "LONG" ? "BUY" : "SELL")) ||
      !(qty >= 0 && qty <= +j.quantity) ||
      (!done && !["NEW", "PARTIALLY_FILLED"].includes(order.status))
    )
      throw Error("Phản hồi GTC không khớp.");
    if (qty < j.filled) throw Error("Khối lượng khớp chưa đồng bộ.");
    if (!qty) {
      if (done) await remove(g, j);
      return;
    }
    if (!(entry > 0)) throw Error("Chưa có giá khớp.");
    const fresh = qty > j.filled;
    if (done && !fresh && !j.inflight) {
      await remove(g, j);
      return;
    }
    if (fresh || j.inflight) {
      const risk = await g.call("v3/positionRisk", { symbol: j.symbol });
      const pos = risk.find(
        (p) => p.symbol === j.symbol && p.positionSide === "BOTH",
      );
      const current = +(pos?.positionAmt ?? 0) * (j.side === "LONG" ? 1 : -1);
      if (
        current <= 0 &&
        done &&
        Date.now() - Number(order.updateTime) > 30000
      ) {
        await remove(g, j);
        return;
      }
      if (
        Math.abs(current - qty) > 1e-10 ||
        !(current > 0) ||
        (+pos.entryPrice > 0 &&
          Math.abs(+pos.entryPrice - entry) > Math.max(+j.tick, entry * 1e-6))
      )
        throw Error("Vị thế đã thay đổi. Kiểm tra phần chờ và TP/SL.");
    }
    if (j.inflight) await completeLeg(g, j, j.inflight, true);
    if (fresh) {
      const levels = {};
      for (const k of ["sl", "tp"]) {
        const amount = Number((qty - j.covered[k]).toFixed(12));
        if (amount <= 0) continue;
        j.inflight = stage(j, k, entry, amount);
        levels[k] = +j.inflight.triggerPrice;
        await save(g, j);
        await completeLeg(g, j, j.inflight, false);
      }
      if (!j.filled)
        emit(g, {
          kind: "entry",
          id: j.id,
          symbol: j.symbol,
          side: j.side,
          entry,
          ...levels,
        });
      j.filled = qty;
      await save(g, j);
    }
    if (done) await remove(g, j);
  }
  async function submit(g, j, params, valid) {
    Object.assign(j, {
      covered: { sl: 0, tp: 0 },
      filled: 0,
      created: Date.now(),
    });
    await save(g, j);
    if (!valid()) {
      await remove(g, j);
      throw Error("Phiên đã thay đổi.");
    }
    let order;
    try {
      order = await g.call("v1/order", params, "POST");
    } catch (e) {
      if (
        Number.isInteger(e.code) &&
        e.code < 0 &&
        ![-1000, -1001, -1006, -1007, -1008].includes(e.code)
      )
        await remove(g, j);
      throw e;
    }
    try {
      await reconcile(g, j, order);
    } catch (e) {
      throw Error(
        j.symbol +
          " · Chưa xác nhận đủ TP/SL. Kiểm tra ngay trên Binance. " +
          e.message,
      );
    }
    if (!+order.executedQty && terminal.has(order.status))
      throw Error("Limit GTC đã hết hiệu lực, chưa khớp.");
    return {
      status: terminal.has(order.status) ? 0 : 1,
      partial: +order.executedQty > 0 && !terminal.has(order.status),
    };
  }
  async function tick(g) {
    const jobs = pending(g);
    if (!jobs.length) {
      g.gtcWarning = "";
      return;
    }
    g.stream?.touch();
    const warnings = [];
    for (const j of jobs) {
      try {
        const o = await g.call("v1/order", {
          symbol: j.symbol,
          origClientOrderId: j.id,
        });
        const before = j.filled;
        await reconcile(g, j, o);
        if (before !== j.filled || terminal.has(o.status)) {
          g.cached = null;
          g.historyAt = 0;
          g.generation++;
        }
      } catch (e) {
        warnings.push(
          j.symbol +
            " · Chưa đối soát được GTC/TP/SL. Kiểm tra Binance" +
            (e.code ? " (" + e.code + ")" : "") +
            ".",
        );
        if (
          e.code === -2013 &&
          !j.filled &&
          !j.inflight &&
          Date.now() - j.created > 120000
        )
          await remove(g, j);
      }
    }
    g.gtcWarning = warnings.join(" ");
  }
  return { submit, tick, pending };
}
