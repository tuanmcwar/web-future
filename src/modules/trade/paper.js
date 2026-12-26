import { charge, cash, signedCost } from "./costs.js";
import { reconciler } from "./funding.js";
import { schema } from "../../database/schema.js";
import { symbolOf } from "../../shared/market.js";
import { defaults, plan, target, settings, money, price } from "./model.js";
import { binanceJson } from "../../exchanges/binance/rest.js";

const positive = (x) => Number.isFinite(x) && x > 0;
const direction = (p) => (p.side === "LONG" ? 1 : -1);
export function finish(p, exit, reason, now) {
  return {
    ...p,
    status: 2,
    exit,
    reason,
    closedAt: now,
    pnl: (exit - p.entry) * direction(p) * p.qty,
  };
}
// One sample per evaluation. A triggered limit stays active until Last crosses its price.
export function advance(p, q, now) {
  const d = direction(p);
  if (p.status === 1) {
    if (d * (q.last - p.entry) > 0) return p;
    return { ...p, status: 0, filledAt: now };
  }
  if (p.status !== 0) return p;
  // Keep both legs eligible until one fills, even across a price gap.
  let next = p;
  for (const key of ["sl", "tp"]) {
    const flag = key + "TriggeredAt";
    const hit =
      key === "tp" ? d * (q.mark - p.tp) >= 0 : d * (q.mark - p.sl) <= 0;
    if (p[flag] == null && !hit) continue;
    if (p[flag] == null) next = { ...next, [flag]: now };
    if (p[key + "Type"] === "Market") return finish(next, q.last, key, now);
    if (d * (q.last - p[key]) >= 0) return finish(next, p[key], key, now);
  }
  return next;
}
function withCosts(p, q) {
  const next = { ...p, rateSnapshot: q?.rate ?? null };
  if (p.status === 0)
    Object.assign(next, {
      fees: charge(p),
      funding: 0,
      fundingCursor: p.filledAt,
      fundingDue: q?.nextFundingTime || null,
    });
  if (p.status === 2) {
    const exit = charge(p, true);
    next.fees = exit == null || p.fees == null ? null : p.fees + exit;
  }
  return next;
}
export function notice(p) {
  const title =
    p.status === 0
      ? "✅ KHỚP LỆNH"
      : p.reason === "tp"
        ? "✅ TAKE PROFIT"
        : p.reason === "manual"
          ? "ĐÓNG THỦ CÔNG"
          : "🔴 STOP LOSS";
  const text = [
    "<b>DEMO · " + title + "</b>",
    p.symbol + " · " + p.side + " · " + p.marginMode + " ×" + p.leverage,
    "Entry " + price(p.entry) + " USDT",
  ];
  text.push(
    "Ký quỹ " +
      money(p.margin) +
      " USDT · Giá trị " +
      money(p.notional) +
      " USDT",
    "TP " +
      price(p.tp) +
      " (+" +
      Number(p.tpPct.toFixed(6)) +
      "%) · " +
      p.tpType,
    "SL " +
      price(p.sl) +
      " (−" +
      Number(p.slPct.toFixed(6)) +
      "%) · " +
      p.slType,
  );
  if (p.status === 2) {
    const pending = p.fundingDue != null && p.fundingDue <= p.closedAt;
    text.push(
      "Exit " + price(p.exit) + " USDT · " + (p[p.reason + "Type"] || "Market"),
      "PnL " +
        signedCost(p.pnl) +
        " USDT (" +
        money((100 * p.pnl) / p.margin) +
        "%)",
      "Funding " +
        (pending ? "đang đối soát" : signedCost(p.funding) + " USDT"),
      "Phí " + signedCost(p.fees == null ? null : -p.fees) + " USDT",
      "Thực nhận " +
        (pending || p.fees == null || p.funding == null
          ? "chưa đủ dữ liệu"
          : signedCost(cash(p)) + " USDT"),
    );
  }
  return { text: text.join("\n") };
}
export async function prices() {
  const get = (path) => binanceJson(path, AbortSignal.timeout(6500));
  const [marks, lasts] = await Promise.all([
    get("fapi/v1/premiumIndex"),
    get("fapi/v2/ticker/price"),
  ]);
  const ticks = new Map(lasts.map((row) => [row.symbol, row]));
  const result = new Map(),
    now = Date.now();
  for (const row of marks) {
    const tick = ticks.get(row.symbol);
    if (
      !positive(+row.markPrice) ||
      !positive(+tick?.price) ||
      !(Math.abs(now - row.time) < 15000) ||
      !(Math.abs(now - tick.time) < 30000)
    )
      continue;
    result.set(row.symbol, {
      last: +tick.price,
      mark: +row.markPrice,
      rate:
        row.lastFundingRate != null &&
        row.lastFundingRate !== "" &&
        Number.isFinite(+row.lastFundingRate)
          ? +row.lastFundingRate
          : null,
      nextFundingTime: +row.nextFundingTime || null,
    });
  }
  return result;
}
export function paperBook(
  { db, userId, healthy },
  options,
  notices,
  load = prices,
  clock = Date.now,
) {
  db.exec(schema.paper);
  const all = db.prepare(
    "SELECT body FROM paper_orders WHERE user_id=? ORDER BY rowid DESC",
  );
  const active = db.prepare(
    "SELECT body FROM paper_orders WHERE user_id=? AND state<2",
  );
  const one = db.prepare(
    "SELECT body FROM paper_orders WHERE id=? AND user_id=?",
  );
  const write = db.prepare(
    "INSERT INTO paper_orders VALUES(?,?,?,?) ON CONFLICT(id,user_id) DO UPDATE SET body=excluded.body,state=excluded.state",
  );
  const config = () => ({
    ...defaults,
    ...options.read().values.tradeDefaults,
  });
  const list = (stmt = all) => stmt.all(userId).map((r) => JSON.parse(r.body));
  let pool = new Map(),
    at = -Infinity,
    pending,
    retry = 0;
  async function refresh() {
    if (clock() - at < 1500) return;
    if (clock() < retry) throw Error("Đang chờ dữ liệu Binance.");
    pending ??= load()
      .then((data) => {
        pool = data;
        at = clock();
      })
      .catch((e) => {
        retry = clock() + (e.code === "RATE_LIMIT" ? 60000 : 5000);
        throw Error("Không cập nhật được giá Binance.");
      })
      .finally(() => {
        pending = null;
      });
    await pending;
  }
  const quote = (s) => (clock() - at < 12000 ? pool.get(s) : null);
  const reconcile = reconciler(db, userId, quote, clock);
  function state() {
    const rows = list().sort((a, b) => b.createdAt - a.createdAt),
      quotes = {};
    for (const p of rows)
      if (p.status < 2) quotes[p.symbol] = quote(p.symbol) ?? null;
    return { rows, quotes, telegramReady: notices.tradeReady() };
  }
  function save(p, event = false) {
    p = { ...p, version: (p.version || 0) + 1 };
    db.exec("BEGIN IMMEDIATE");
    try {
      write.run(p.id, userId, p.status, JSON.stringify(p));
      const preferences = config();
      const eventKey =
        p.status === 0
          ? "notifyEntry"
          : p.reason === "manual"
            ? "notifyClose"
            : p.reason === "tp"
              ? "notifyTP"
              : "notifySL";
      if (event && preferences.telegram && preferences[eventKey])
        notices.trade(p.id, p.symbol, p.status, notice(p));
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    return p;
  }
  function check() {
    if (healthy && !healthy())
      throw Error("Tạm dừng mô phỏng do mất kết nối Turso.");
  }
  async function tick() {
    check();
    if (!active.get(userId)) return;
    await refresh();
    check();
    for (const p of list(active)) {
      const q = quote(p.symbol);
      if (!q) continue;
      const next = advance(p, q, clock());
      if (next !== p)
        save(
          next.status !== p.status ? withCosts(next, q) : next,
          next.status !== p.status,
        );
      else if (
        p.status === 0 &&
        q.nextFundingTime &&
        q.nextFundingTime < p.fundingDue
      )
        save({ ...p, fundingDue: q.nextFundingTime });
    }
  }
  async function act(input, valid) {
    const { action, id } = input;
    if (typeof id !== "string" || !/^[-a-z0-9]{12,64}$/i.test(id))
      throw Error("Mã lệnh không hợp lệ.");
    if (action === "place" || action === "close") await refresh();
    check();
    if (!valid()) throw Error("Phiên đã hết hạn.");
    const raw = one.get(id, userId);
    const old = raw && JSON.parse(raw.body);
    if (action === "place") {
      if (old) return old;
      const v = config(),
        symbol = symbolOf(input.symbol),
        q = quote(symbol);
      if (!q) throw Error("Chưa có giá mới cho " + symbol + ".");
      const { type, side, margin, leverage, tpPct, slPct, tpType, slType } =
        input;
      if (
        !["Market", "Limit"].includes(type) ||
        !["LONG", "SHORT"].includes(side)
      )
        throw Error("Loại lệnh không hợp lệ.");
      const form = settings({
        ...v,
        margin,
        leverage,
        tp: tpPct,
        sl: slPct,
        tpType,
        slType,
      });
      const order = plan(side, type === "Market" ? q.last : input.entry, form);
      if (!order || order.entry < 1e-15 || order.entry > 1e12)
        throw Error("Kiểm tra giá và thông số lệnh.");
      const rows = list(),
        opened = rows.filter((r) => r.status < 2);
      if (
        opened.length >= v.maxTrades ||
        margin >
          1250 +
            rows.reduce((n, r) => n + cash(r), 0) -
            opened.reduce((n, r) => n + r.margin, 0)
      )
        throw Error("Vượt giới hạn số lệnh hoặc ký quỹ.");
      const row = advance(
        {
          ...order,
          id,
          symbol,
          type,
          maker: v.maker,
          taker: v.taker,
          status: 1,
          createdAt: clock(),
        },
        q,
        clock(),
      );
      return save(row.status === 0 ? withCosts(row, q) : row, row.status === 0);
    }
    if (!old || old.version !== input.version)
      throw Error("Trạng thái đã thay đổi. Vui lòng kiểm tra lại.");
    if (action === "cancel" && old.status === 1)
      return save({
        ...old,
        status: 3,
        rateSnapshot: quote(old.symbol)?.rate ?? null,
        closedAt: clock(),
      });
    if (old.status !== 0) throw Error("Vị thế không mở.");
    if (action === "close") {
      const q = quote(old.symbol);
      if (!q) throw Error("Chưa có giá đóng mới.");
      return save(withCosts(finish(old, q.last, "manual", clock()), q), true);
    }
    if (action !== "edit") throw Error("Thao tác không hợp lệ.");
    const result = { ...old };
    for (const k of ["tp", "sl"]) {
      const mode = input[k + "Type"],
        value = input[k],
        t = target(old.entry, old.side, k, value, true);
      if (!positive(value) || !t.valid || !["Market", "Limit"].includes(mode))
        throw Error("Giá hoặc loại TP/SL không hợp lệ.");
      if (value !== old[k] || mode !== old[k + "Type"])
        delete result[k + "TriggeredAt"];
      result[k] = value;
      result[k + "Type"] = mode;
      result[k + "Pct"] = t.pct;
    }
    return save(result);
  }
  return { tick, state, act, reconcile };
}
