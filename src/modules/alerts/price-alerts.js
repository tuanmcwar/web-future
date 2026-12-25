import { request } from "../../exchanges/binance/feed.js";
import { universe } from "../search/scan.js";
import { setTimeout as sleep } from "node:timers/promises";
import { WEEK, metrics } from "./metrics.js";
import { frames } from "../../shared/frames.js";
import { subscribe } from "../../exchanges/binance/kline-stream.js";

export function priceAlerts(
  db,
  {
    get = request,
    now = Date.now,
    spacing = 55,
    stream = subscribe,
    notify = () => {},
    follow = () => {},
  } = {},
) {
  const stmt = (q) => db.prepare(q);
  db.exec(`CREATE TABLE IF NOT EXISTS price_rule(id INTEGER PRIMARY KEY,body TEXT);
 CREATE TABLE IF NOT EXISTS price_hits(t INTEGER,s TEXT,body TEXT,PRIMARY KEY(t,s));`);
  if (
    !stmt("PRAGMA table_info(price_hits)")
      .all()
      .some((x) => x.name === "frame")
  ) {
    db.exec(`BEGIN IMMEDIATE;
 ALTER TABLE price_hits RENAME TO previous_hits;
 CREATE TABLE price_hits(t INTEGER,frame TEXT,s TEXT,body TEXT,PRIMARY KEY(t,frame,s));
 INSERT INTO price_hits SELECT t,'1h',s,body FROM previous_hits;
 DROP TABLE previous_hits;
 COMMIT;`);
  }
  const insert = stmt("INSERT OR IGNORE INTO price_hits VALUES(?,?,?,?)");
  const stored = JSON.parse(
    stmt("SELECT body FROM price_rule WHERE id=1").get()?.body || "null",
  );
  let rule = {
    enabled: true,
    direction: "up",
    threshold: 10,
    frame: "1h",
    ...stored,
  };
  delete rule.until;
  const persist = () =>
    stmt("INSERT OR REPLACE INTO price_rule VALUES(1,?)").run(
      JSON.stringify(rule),
    );
  persist();
  const boundary = () =>
    Math.floor(now() / frames[rule.frame]) * frames[rule.frame];
  let symbols = [],
    listed = new Map(),
    socket,
    refresh = 0,
    clean = 0,
    blocked = 0,
    rev = 0,
    loading = false,
    running = false,
    first = boundary(),
    completed = first - frames[rule.frame],
    retry = 0,
    next = 0,
    infoError = "",
    error = "",
    failures = 0,
    done = 0;
  const seen = new Map();
  function configure({ enabled, direction, threshold, frame = rule.frame }) {
    if (
      typeof enabled !== "boolean" ||
      !["up", "down"].includes(direction) ||
      !Number.isFinite(threshold) ||
      threshold < 0 ||
      threshold > 100000 ||
      typeof frame !== "string" ||
      !Object.hasOwn(frames, frame)
    )
      throw Error("Điều kiện không hợp lệ");
    if (
      enabled === rule.enabled &&
      direction === rule.direction &&
      threshold === rule.threshold &&
      frame === rule.frame
    )
      return;
    rule = { enabled, direction, threshold, frame };
    persist();
    rev++;
    socket?.stop();
    socket = null;
    seen.clear();
    completed = boundary();
    first = completed + frames[frame];
    refresh = retry = failures = done = 0;
    infoError = error = "";
    symbols = [];
    listed.clear();
    loading = running = false;
  }
  function view(page = 0) {
    const t = now(),
      cut = t - WEEK;
    const count = stmt(
      "SELECT COUNT(*) n FROM (SELECT 1 FROM price_hits WHERE t>? GROUP BY t,frame)",
    ).get(cut).n;
    const pages = Math.max(1, Math.ceil(count / 5));
    page = Math.min(pages - 1, Math.max(0, Math.floor(Number(page) || 0)));
    const rows = stmt(`SELECT t,frame,body FROM price_hits JOIN
 (SELECT t,frame FROM price_hits WHERE t>? GROUP BY t,frame ORDER BY t DESC,frame LIMIT 5 OFFSET ?) USING(t,frame)
 ORDER BY t DESC,frame`)
      .all(cut, page * 5)
      .map((r) => ({ t: r.t, frame: r.frame, ...JSON.parse(r.body) }));
    return {
      rule,
      running,
      connected: socket?.connected() || 0,
      total: symbols.length,
      done,
      failures,
      error: infoError || error,
      now: t,
      next: rule.enabled ? boundary() + frames[rule.frame] : null,
      rows,
      page,
      pages,
    };
  }
  function record(s, end, k) {
    if (seen.get(s) === end) return;
    const hit = metrics(s, k, rule);
    if (hit) {
      let changed, tracking;
      db.exec("SAVEPOINT price_hit");
      try {
        changed = insert.run(end, rule.frame, s, JSON.stringify(hit)).changes;
        if (changed && rule.frame === "1h") {
          tracking = follow(s, rule.frame, now());
          if (tracking === "full")
            db.prepare(
              "UPDATE price_hits SET body=? WHERE t=? AND frame=? AND s=?",
            ).run(JSON.stringify({ ...hit, full: true }), end, rule.frame, s);
        }
        db.exec("RELEASE price_hit");
      } catch (e) {
        db.exec("ROLLBACK TO price_hit; RELEASE price_hit");
        throw e;
      }
      if (changed) notify(tracking, s);
    }
    seen.set(s, end);
  }
  function accept(s, k) {
    const end = Number(k.T) + 1,
      ms = frames[rule.frame];
    if (
      !rule.enabled ||
      !listed.has(s) ||
      k.i !== rule.frame ||
      k.x !== true ||
      end !== boundary() ||
      end < first ||
      Number(k.t) !== end - ms
    )
      return;
    try {
      record(s, end, [k.t, k.o, , , k.c, , k.T, k.q, , , k.Q]);
    } catch (e) {
      error = e.message;
    }
  }
  function backoff(e) {
    if (e.retryMs || /HTTP (429|418)/.test(e.message))
      blocked = Math.max(blocked, now() + Math.max(120000, e.retryMs || 0));
  }
  async function tick() {
    const time = now(),
      id = rev;
    if (time >= clean) {
      stmt("DELETE FROM price_hits WHERE t<=?").run(time - WEEK);
      clean = time + 60000;
    }
    if (!rule.enabled || loading || time < blocked) return;
    if (time >= refresh && !running) {
      loading = true;
      try {
        const { symbols: items } = await get("exchangeInfo");
        if (id !== rev) return;
        const names = universe(items);
        if (!names.length) throw Error("Không có danh sách mã");
        listed = new Map(items.map((x) => [x.symbol, x.onboardDate || 0]));
        if (!socket || names.join() !== symbols.join()) {
          socket?.stop();
          symbols = names;
          socket = stream(names, rule.frame, (s, k) => {
            if (id === rev) accept(s, k);
          });
        }
        refresh = now() + 300000;
        infoError = "";
      } catch (e) {
        if (id !== rev) return;
        infoError = "Danh sách coin · " + e.message;
        refresh = now() + 15000;
        backoff(e);
      } finally {
        if (id === rev) loading = false;
      }
    }
    const end = boundary(),
      ms = frames[rule.frame];
    if (
      !symbols.length ||
      running ||
      completed >= end ||
      now() < Math.max(retry, blocked, end + 1500)
    )
      return;
    running = true;
    failures = 0;
    error = "";
    const missing = symbols.filter(
      (s) => listed.get(s) < end && seen.get(s) !== end,
    );
    done = symbols.length - missing.length;
    let cursor = 0,
      networkErrors = 0;
    const active = () =>
      id === rev &&
      now() >= blocked &&
      boundary() === end &&
      networkErrors < 12;
    async function worker() {
      while (active() && cursor < missing.length) {
        const s = missing[cursor++];
        const at = Math.max(now(), next);
        next = at + spacing;
        if (at > now()) await sleep(at - now());
        if (!active()) return;
        if (seen.get(s) !== end) {
          try {
            const rows = await get(
              "klines?" +
                new URLSearchParams({
                  symbol: s,
                  interval: rule.frame,
                  startTime: end - ms,
                  endTime: end - 1,
                  limit: 1,
                }),
            );
            if (id !== rev || end !== boundary()) return;
            const k = rows.find(
              (k) => Number(k[0]) === end - ms && Number(k[6]) === end - 1,
            );
            if (!k) throw Error("Thiếu nến đã đóng");
            record(s, end, k);
          } catch (e) {
            if (id !== rev) return;
            backoff(e);
            if (seen.get(s) !== end) {
              if (
                e.code === "NETWORK" ||
                e.message === "fetch failed" ||
                e.name === "TimeoutError"
              )
                networkErrors++;
              failures++;
              error = s + " · " + e.message;
              continue;
            }
          }
        }
        done++;
      }
    }
    try {
      await Promise.all(
        Array.from({ length: Math.min(12, missing.length) }, worker),
      );
      if (id !== rev || boundary() !== end) return;
      if (failures || done !== symbols.length) {
        retry = now() + 15000;
        return;
      }
      completed = end;
      rule.at = now();
      persist();
    } finally {
      if (id === rev) running = false;
    }
  }
  return {
    tick,
    configure,
    view,
    stop() {
      rev++;
      socket?.stop();
    },
  };
}
