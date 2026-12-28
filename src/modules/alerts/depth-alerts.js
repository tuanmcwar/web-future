import { schema } from "../../database/schema.js";
import { INTERVAL } from "../../shared/market.js";
import { averageImbalance } from "../orderbook/book.js";

const retention = 7 * 86400000;
// Called once, inside the transaction for a newly inserted price hit.
export function followPrice(store, s, frame, now) {
  return followSymbol(store, s, now, "PUMP " + frame.toUpperCase());
}
export function followSymbol(store, s, now, tag = "BASIS") {
  store.expire(now);
  if (store.renew(s, now).changes) {
    store.tag(s, tag, now);
    return "renewed";
  }
  const coins = store.list();
  if (coins.length >= 50) return "full";
  for (let i = 0; ; i++) {
    const x = 40 + (i % 4) * 382,
      y = 90 + Math.floor(i / 4) * 380;
    if (
      coins.every((c) => Math.abs(c.x - x) >= 365 || Math.abs(c.y - y) >= 370)
    ) {
      store.add(s, x, y, now, tag);
      return "added";
    }
  }
}
export function depthAlerts(store, ob = false) {
  const { db } = store;
  const prefix = ob ? "ob" : "depth";
  if (ob) {
    db.exec(schema.obSettings);
    db.exec(schema.obHits);
  } else db.exec(schema.depth);
  const saved = JSON.parse(
    db.prepare(`SELECT body FROM ${prefix}_settings WHERE id=1`).get()?.body ??
      "null",
  );
  let rule = ob
    ? (saved?.rule ?? {
        enabled: true,
        direction: "both",
        threshold: 50,
        mode: "both",
        depth: 5,
        reversal: true,
      })
    : (saved ?? { enabled: true, direction: "both", threshold: 50 });
  const paused = ob ? db.prepare("SELECT 1 FROM ob_pause WHERE s=?") : null;
  const freeze = ob
    ? db.prepare("INSERT OR IGNORE INTO ob_pause VALUES(?,?,?)")
    : null;
  if (ob && saved?.paused) {
    for (const s of saved.paused)
      if (db.prepare("SELECT 1 FROM coins WHERE s=?").get(s)) remember(s);
    persist(rule);
  }
  function remember(s, at) {
    const r = at
      ? db.prepare("SELECT * FROM ob_hits WHERE s=? AND t=?").get(s, at)
      : db
          .prepare("SELECT * FROM ob_hits WHERE s=? ORDER BY t DESC LIMIT 1")
          .get(s);
    if (!r) return false;
    freeze.run(
      s,
      r.t,
      JSON.stringify({
        ...JSON.parse(r.body),
        s,
        t: r.t,
        kind: "ob",
        frame: "15m",
      }),
    );
    return true;
  }
  let previous;
  const insert = db.prepare(
    `INSERT OR IGNORE INTO ${prefix}_hits VALUES(?,?,?)`,
  );
  function persist(next) {
    db.prepare(`INSERT OR REPLACE INTO ${prefix}_settings VALUES(1,?)`).run(
      JSON.stringify(ob ? { rule: next } : next),
    );
    rule = next;
  }
  function pause(s, value, at) {
    if (!ob || typeof value !== "boolean")
      throw Error("Trạng thái không hợp lệ");
    if (value) {
      if (
        !db.prepare("SELECT 1 FROM coins WHERE s=?").get(s) ||
        !remember(s, at)
      )
        throw Error("Coin không còn theo dõi hoặc tín hiệu đã hết hạn.");
    } else db.prepare("DELETE FROM ob_pause WHERE s=?").run(s);
    if (
      value &&
      db.prepare("SELECT 1 FROM sqlite_master WHERE name='notify_queue'").get()
    )
      db.prepare(
        "UPDATE notify_queue SET tg=0,web=0 WHERE kind='ob' AND s=?",
      ).run(s);
  }
  function configure({
    enabled,
    direction,
    threshold,
    mode = "snapshot",
    depth,
    reversal,
  }) {
    if (
      (!["snapshot", "average"].includes(mode) && !(ob && mode === "both")) ||
      (ob && (![5, 10].includes(depth) || typeof reversal !== "boolean")) ||
      typeof enabled !== "boolean" ||
      !["both", "buy", "sell"].includes(direction) ||
      !Number.isFinite(threshold) ||
      threshold < 0 ||
      threshold > 100000
    )
      throw Error("Điều kiện Order Book không hợp lệ");
    persist({
      enabled,
      direction,
      threshold,
      mode,
      ...(ob ? { depth, reversal } : {}),
    });
    previous = null;
  }
  if (!rule.mode) configure({ ...rule, mode: "snapshot" });
  function read(r, snapshot) {
    const a = r.data,
      ten = rule.depth === 10;
    if (snapshot && (a.onlyAverage || r.t - r.slot * INTERVAL >= 5000)) return;
    const source = snapshot ? a : a.average;
    const v = ten ? source?.ten : source;
    if (
      !v ||
      (!snapshot && (v.count !== 900 || source.end !== r.slot * INTERVAL))
    )
      return;
    const narrow = snapshot && !ten;
    const buy = narrow ? v.buy?.total : v.buy,
      sell = narrow ? v.sell?.total : v.sell;
    const imb = averageImbalance(buy, sell);
    if (!Number.isFinite(imb)) return;
    return {
      buy,
      sell,
      imb,
      limited: narrow ? Number(v.buy.range < 5 || v.sell.range < 5) : v.limited,
    };
  }
  function evaluate(s, t) {
    const slot = Math.floor(t / INTERVAL),
      end = slot * INTERVAL;
    if (
      !rule.enabled ||
      (ob &&
        !db
          .prepare("SELECT 1 FROM coin_tags WHERE s=? AND tag='BASIS'")
          .get(s)) ||
      t - end >= 5000 ||
      !db.prepare("SELECT 1 FROM coins WHERE s=? AND expires>?").get(s, t)
    )
      return false;

    const pair = db
      .prepare(
        "SELECT slot,t,body FROM history WHERE s=? AND slot BETWEEN ? AND ? ORDER BY slot",
      )
      .all(s, slot - 1, slot);
    if (pair.length !== 2) return false;
    for (const row of pair) row.data = JSON.parse(row.body);
    let hit,
      complete = false,
      limited = false;
    for (const snapshot of rule.mode === "both"
      ? [false, true]
      : [rule.mode === "snapshot"]) {
      const [prev, cur] = pair.map((r) => read(r, snapshot));
      if (!prev || !cur) continue;
      complete = true;
      limited ||= !!(prev.limited || cur.limited);
      const side = cur.imb > 0 ? "buy" : "sell",
        gap = Math.abs(cur.imb);
      if (
        prev.imb * cur.imb >= 0 ||
        (!rule.reversal && gap <= rule.threshold) ||
        (rule.direction !== "both" && rule.direction !== side)
      )
        continue;
      hit = {
        ...cur,
        limited: (prev.limited || 0) + (cur.limited || 0),
        snapshot,
        at: end,
        side,
        gap,
        before: prev.imb,
        ...(ob
          ? {
              depth: rule.depth,
              muted: !!paused.get(s),
              snapshots: pair.map((r) => read(r, true)?.imb ?? null),
              averages: pair.map((r) => read(r, false)?.imb ?? null),
            }
          : {}),
      };
      break;
    }
    if (!complete) return false;
    if (!previous || previous.end !== end)
      previous = {
        end,
        at: end,
        total: ob
          ? db
              .prepare(
                "SELECT COUNT(*) n FROM coin_tags JOIN coins USING(s) WHERE tag='BASIS' AND expires>?",
              )
              .get(t).n
          : store.list().length,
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
    if (limited) previous.limited++;
    if (!hit) return false;
    // Queue the first notification and freeze both data sources atomically.
    let changed;
    if (ob) db.exec("SAVEPOINT ob_signal");
    try {
      changed = insert.run(end, s, JSON.stringify(hit)).changes;
      if (ob && changed && !hit.muted) remember(s, end);
      if (ob) db.exec("RELEASE ob_signal");
    } catch (e) {
      if (ob) db.exec("ROLLBACK TO ob_signal; RELEASE ob_signal");
      throw e;
    }
    previous.hits += changed;
    return !!changed;
  }
  const clean = (t) =>
    db.prepare(`DELETE FROM ${prefix}_hits WHERE t<=?`).run(t - retention);
  function view(page = 0, t = Date.now()) {
    const cut = t - retention;
    const pages = Math.max(
      1,
      Math.ceil(
        db
          .prepare(
            `SELECT count(distinct t) AS n FROM ${prefix}_hits WHERE t>?`,
          )
          .get(cut).n / 5,
      ),
    );
    page = Math.min(pages - 1, Math.max(0, Math.floor(Number(page) || 0)));
    const rows = db
      .prepare(
        `SELECT * FROM ${prefix}_hits WHERE t IN (SELECT DISTINCT t FROM ${prefix}_hits WHERE t>? ORDER BY t DESC LIMIT 5 OFFSET ?) ORDER BY t DESC,s`,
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
      ...(ob
        ? {
            paused: db
              .prepare("SELECT s FROM ob_pause")
              .all()
              .map((r) => r.s),
          }
        : {}),
      rule: {
        ...(ob ? { depth: rule.depth, reversal: rule.reversal } : {}),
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
  return {
    pause,
    evaluate,
    configure,
    clean,
    view,
    enabled: () => rule.enabled,
  };
}
