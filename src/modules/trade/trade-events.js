import { schema } from "../../database/schema.js";
import { defaults, price } from "./model.js";

export function tradeEvents({ db, userId }, options, notices) {
  db.exec(schema.tradeWatch);
  const config = () => ({
    ...defaults,
    ...options.read().values.tradeDefaults,
  });
  const pending = db.prepare(
    "SELECT id,body FROM trading_watch WHERE user_id=? AND account=? AND id NOT LIKE 'fw-e-%' ORDER BY rowid",
  );
  const remove = db.prepare(
    "DELETE FROM trading_watch WHERE user_id=? AND id=?",
  );
  function record(g, event) {
    const prefs = config();
    if (!prefs.telegram || !notices?.tradeReady()) return;
    const { kind, symbol, side, id, entry, tp, sl, exit } = event;
    if (kind === "watch") {
      db.prepare("INSERT OR IGNORE INTO trading_watch VALUES(?,?,?,?)").run(
        id,
        userId,
        g.account,
        JSON.stringify(event),
      );
      return;
    }
    const choice = {
      entry: "notifyEntry",
      close: "notifyClose",
      tp: "notifyTP",
      sl: "notifySL",
    }[kind];
    if (!prefs[choice]) return;
    const detail = (x) =>
      price(x) + " (" + Math.abs((x / entry - 1) * 100).toFixed(2) + "%)";
    const lines = [
      g.mode + " · " + symbol + " · " + side,
      {
        entry: "Khớp lệnh",
        tp: "Chốt lời",
        sl: "Cắt lỗ",
        close: "Đóng thủ công",
      }[kind],
      "Entry " + price(entry),
    ];
    if (tp && sl) lines.push("TP " + detail(tp), "SL " + detail(sl));
    if (exit) lines.push("Giá đóng " + detail(exit));
    notices.trade(g.mode + "-" + id, symbol, kind, { text: lines.join("\n") });
  }
  let busy = false,
    index = 0;
  async function tick(active) {
    if (busy || !config().telegram || !notices?.tradeReady()) return;
    busy = true;
    try {
      const g = active();
      if (!g) return;
      const rows = pending.all(userId, g.account);
      if (!rows.length) return;
      const { id, body } = rows[index++ % rows.length];
      const item = JSON.parse(body);
      const a = await g.call("v1/algoOrder", { clientAlgoId: id });
      if (g !== active()) return;
      if (a.actualOrderId && String(a.actualOrderId) !== "0") {
        const fill = await g.call("v1/order", {
          symbol: item.symbol,
          orderId: a.actualOrderId,
        });
        if (g !== active()) return;
        if (fill.status === "FILLED" && +fill.avgPrice > 0)
          record(g, { ...item, kind: item.leg, exit: +fill.avgPrice });
        else if (!["CANCELED", "EXPIRED", "REJECTED"].includes(fill.status))
          return;
      } else if (!["CANCELED", "EXPIRED", "REJECTED"].includes(a.algoStatus))
        return;
      remove.run(userId, id);
    } finally {
      busy = false;
    }
  }
  return { record, tick };
}
