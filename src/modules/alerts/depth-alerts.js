import { INTERVAL } from "../../shared/market.js";
import { averageImbalance } from "../orderbook/book.js";

const retention = 7 * 86400000;
// Called once, inside the transaction for a newly inserted price hit.
export function followPrice(store, s, frame, now) {
  if (frame !== "1h") return;
  return followSymbol(store, s, now);
}
export function followSymbol(store, s, now) {
  store.expire(now);
  if (store.renew(s, now).changes) return "renewed";
  const coins = store.list();
  if (coins.length >= 50) return "full";
  for (let i = 0; ; i++) {
    const x = 40 + (i % 4) * 382,
      y = 90 + Math.floor(i / 4) * 380;
    if (
      coins.every((c) => Math.abs(c.x - x) >= 365 || Math.abs(c.y - y) >= 370)
    ) {
      store.add(s, x, y, now);
      return "added";
    }
  }
}
export function depthAlerts(store) {
  const { db } = store;
  db.exec(`CREATE TABLE IF NOT EXISTS depth_settings(id INTEGER PRIMARY KEY, body TEXT);
 CREATE TABLE IF NOT EXISTS depth_hits(t INTEGER,s TEXT,body TEXT, PRIMARY KEY(t,s));`);
  let rule = JSON.parse(
    db.prepare("SELECT body FROM depth_settings WHERE id=1").get()?.body ||
      "null",
  ) || { enabled: true, direction: "both", threshold: 50 };
  let previous;
  if (!rule.mode) configure({ ...rule, mode: "snapshot" });
  const insert = db.prepare("INSERT OR IGNORE INTO depth_hits VALUES(?,?,?)");

  function configure({ enabled, direction, threshold, mode = "snapshot" }) {
    if (
      !["snapshot", "average"].includes(mode) ||
      typeof enabled !== "boolean" ||
      !["both", "buy", "sell"].includes(direction) ||
      !Number.isFinite(threshold) ||
      threshold < 0 ||
      threshold > 100000
    )
      throw Error("Điều kiện Order Book không hợp lệ");
    const updated = { enabled, direction, threshold, mode };
    db.prepare("INSERT OR REPLACE INTO depth_settings VALUES(1,?)").run(
      JSON.stringify(updated),
    );
    rule = updated;
    previous = null;
  }
  function evaluate(s, t) {
    const slot = Math.floor(t / INTERVAL),
      end = slot * INTERVAL;
    if (
      !rule.enabled ||
      t - end >= 5000 ||
      !db.prepare("SELECT 1 FROM coins WHERE s=? AND expires>?").get(s, t)
    )
      return false;
    const snapshot = rule.mode === "snapshot";
    const pair = db
      .prepare(
        "SELECT slot,t,body FROM history WHERE s=? AND slot BETWEEN ? AND ? ORDER BY slot",
      )
      .all(s, slot - 1, slot);
    if (pair.length !== 2) return false;
    const values = pair.map((r) => {
      const a = JSON.parse(r.body);
      if (snapshot && (a.onlyAverage || r.t - r.slot * INTERVAL >= 5000))
        return;
      if (
        !snapshot &&
        (a.average?.count !== 900 || a.average.end !== r.slot * INTERVAL)
      )
        return;
      const buy = snapshot ? a.buy?.total : a.average.buy,
        sell = snapshot ? a.sell?.total : a.average.sell;
      const imb = averageImbalance(buy, sell);
      if (!Number.isFinite(imb)) return;
      return {
        buy,
        sell,
        imb,
        limited: snapshot
          ? Number(a.buy.range < 5 || a.sell.range < 5)
          : a.average.limited,
      };
    });
    const [prev, cur] = values;
    if (!prev || !cur) return false;
    if (!previous || previous.end !== end)
      previous = {
        end,
        at: end,
        total: store.list().length,
        complete: 0,
        skipped: 0,
        limited: 0,
        hits: 0,
        checked: new Set(),
      };
    if (previous.checked.has(s)) return false;
    previous.checked.add(s);
    previous.complete++;
    previous.skipped = previous.total - previous.complete;
    if (cur.limited || prev.limited) previous.limited++;
    const side = cur.imb > 0 ? "buy" : "sell",
      gap = Math.abs(cur.imb);
    if (
      prev.imb * cur.imb >= 0 ||
      gap <= rule.threshold ||
      (rule.direction !== "both" && rule.direction !== side)
    )
      return false;
    const changed = insert.run(
      end,
      s,
      JSON.stringify({
        ...cur,
        limited: (prev.limited || 0) + (cur.limited || 0),
        snapshot,
        at: end,
        side,
        gap,
        before: prev.imb,
      }),
    ).changes;
    previous.hits += changed;
    return !!changed;
  }
  const clean = (t) =>
    db.prepare("DELETE FROM depth_hits WHERE t<=?").run(t - retention);
  function view(page = 0, t = Date.now()) {
    const cut = t - retention;
    const pages = Math.max(
      1,
      Math.ceil(
        db
          .prepare("SELECT count(distinct t) AS n FROM depth_hits WHERE t>?")
          .get(cut).n / 5,
      ),
    );
    page = Math.min(pages - 1, Math.max(0, Math.floor(Number(page) || 0)));
    const rows = db
      .prepare(
        `SELECT * FROM depth_hits WHERE t IN (SELECT DISTINCT t FROM depth_hits WHERE t>? ORDER BY t DESC LIMIT 5 OFFSET ?) ORDER BY t DESC,s`,
      )
      .all(cut, page * 5)
      .map((r) => {
        const body = JSON.parse(r.body);
        return {
          t: r.t,
          s: r.s,
          frame: "15m",
          ...body,
          imb: averageImbalance(body.buy, body.sell),
        };
      });
    return {
      previous: previous ? { ...previous, checked: undefined } : null,
      rule: {
        mode: rule.mode,
        enabled: rule.enabled,
        direction: rule.direction,
        threshold: rule.threshold,
      },
      page,
      pages,
      rows,
      now: t,
      next: (Math.floor(t / INTERVAL) + 1) * INTERVAL,
    };
  }
  return { evaluate, configure, clean, view, enabled: () => rule.enabled };
}
