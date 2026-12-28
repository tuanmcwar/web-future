import { schema } from "../../database/schema.js";
import { request } from "../../exchanges/binance/feed.js";
import { universe } from "../search/scan.js";
import { subscribe } from "../../exchanges/binance/kline-stream.js";
import { followSymbol } from "../alerts/depth-alerts.js";
import { setTimeout as sleep } from "node:timers/promises";
import { M, WEEK, defaults, validateRule, merge, signal } from "./rules.js";

export function basis(
  store,
  {
    now = Date.now,
    get = request,
    stream = subscribe,
    notify = () => {},
    spacing = 95,
  } = {},
) {
  const db = store.db,
    sql = (q) => db.prepare(q);
  db.exec(schema.basis);
  const rules = { ...defaults };
  for (const x of sql("SELECT * FROM basis_settings").all())
    rules[x.kind] = JSON.parse(x.body);
  const boundary = () => Math.floor(now() / M) * M;
  const pool = new Map(),
    live = new Map();
  let socket,
    refresh = 0,
    blocked = 0,
    slot = 0,
    busy = false,
    clean = 0,
    next = 0,
    error = "",
    retry = 0,
    last = 0;
  const seen = new Set();
  function configure(kind, input) {
    const r = validateRule(kind, input);
    sql("INSERT OR REPLACE INTO basis_settings VALUES(?,?)").run(
      kind,
      JSON.stringify(r),
    );
    rules[kind] = r;
    if (!rules.pump.enabled && !rules.recovery.enabled) {
      socket?.stop();
      socket = null;
      refresh = 0;
    }
  }
  async function api(path) {
    if (now() < blocked) throw Error("Đang chờ giới hạn Binance");
    try {
      return await get(path);
    } catch (e) {
      if (e.retryMs) blocked = now() + e.retryMs;
      throw e;
    }
  }
  async function candles(s, side, end, limit, step = M) {
    const q = new URLSearchParams({
      [side === "f" ? "symbol" : "pair"]: s,
      interval: step === M ? "15m" : "5m",
      limit,
      endTime: end - 1,
    });
    const data = await api(
      (side === "f" ? "klines" : "indexPriceKlines") + "?" + q,
    );
    if (!Array.isArray(data)) throw Error("Thiếu dữ liệu nến");
    return data.flatMap((k) => {
      const t = Number(k[0]) + step;
      return t % step === 0 &&
        t <= end &&
        +k[6] === t - 1 &&
        +k[4] > 0 &&
        Number.isFinite(+k[4])
        ? [[t, +k[4]]]
        : [];
    });
  }
  function put(map, t, p) {
    map.set(t, p);
    for (const key of map.keys()) if (key < t - 100 * M) map.delete(key);
  }
  async function markets() {
    const names = universe((await api("exchangeInfo")).symbols);
    if (!names.length) throw Error("Chưa có danh sách USDT Perpetual");
    if (!socket || names.join() !== [...pool.keys()].join()) {
      socket?.stop();
      const old = new Map(pool);
      pool.clear();
      for (const s of names)
        pool.set(s, old.get(s) || { f: new Map(), i: new Map() });
      socket = stream(names, "15m", (s, k) => {
        const a = pool.get(s),
          t = Number(k.t) + M;
        if (
          a &&
          t % M === 0 &&
          +k.T === t - 1 &&
          +k.c > 0 &&
          Number.isFinite(+k.c)
        )
          put(a.f, t, +k.c);
      });
    }
    refresh = now() + 300000;
  }
  const insert = sql("INSERT OR IGNORE INTO basis_hits VALUES(?,?,?,?,?)");
  function record(kind, s, t, rows, hit) {
    const body = { ...hit, s, t, kind, rule: rules[kind] };
    db.exec("BEGIN IMMEDIATE");
    let result;
    try {
      if (
        insert.run(kind, t, s, JSON.stringify(body), JSON.stringify(rows))
          .changes
      ) {
        result = followSymbol(store, s, now());
        if (result === "full")
          sql("UPDATE basis_hits SET body=? WHERE kind=? AND t=? AND s=?").run(
            JSON.stringify({ ...body, full: true }),
            kind,
            t,
            s,
          );
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    if (result) notify(result, s);
  }
  async function scan(s, a, t) {
    for (const side of ["i", "f"]) {
      const m = a[side];
      const size = Math.max(
        20,
        rules.recovery.lookback,
        rules.recovery.count + 1,
      );
      let warm = true;
      for (let j = 1; j < size; j++)
        if (!m.has(t - j * M)) {
          warm = false;
          break;
        }
      if (warm && m.has(t)) continue;
      for (const [time, p] of await candles(
        s,
        side,
        t,
        warm ? 2 : Math.max(size, 99),
      ))
        put(m, time, p);
    }
    if (t !== boundary()) return;
    let rows = merge(a.f, a.i)
      .filter((x) => x.t <= t)
      .slice(-101);
    if (rows.at(-1)?.t !== t || rows.at(-2)?.t !== t - M)
      throw Error("Thiếu cặp nến Futures / Index");
    for (const [kind, r] of Object.entries(rules)) {
      let hit = signal(kind, r, rows);
      if (!hit) continue;
      // Complete the chart only for matches, without delaying other symbols.
      if (rows.length < 101) {
        try {
          const [f, i] = await Promise.all(
            ["f", "i"].map((side) => candles(s, side, t, 101)),
          );
          const more = merge(new Map(f), i).filter((x) => x.t < rows[0].t);
          rows = [...more, ...rows].slice(-101);
          for (const x of more) {
            a.i.set(x.t, x.i);
            a.f.set(x.t, x.f);
          }
          hit = signal(kind, r, rows);
        } catch {}
      }
      if (t === boundary() && rules[kind] === r) record(kind, s, t, rows, hit);
    }
    seen.add(s);
  }
  async function tick() {
    if (busy) return;
    if (now() >= clean) {
      sql("DELETE FROM basis_hits WHERE t<=?").run(now() - WEEK);
      clean = now() + 60000;
    }
    if (
      !(rules.pump.enabled || rules.recovery.enabled) ||
      now() < blocked ||
      now() < retry
    )
      return;
    busy = true;
    try {
      if (now() >= refresh) {
        await markets();
        for (const s of seen) if (!pool.has(s)) seen.delete(s);
      }
      const t = boundary();
      if (t !== slot) {
        slot = t;
        seen.clear();
        error = "";
      }
      if (now() < t + 10000 || [...pool.keys()].every((s) => seen.has(s)))
        return;
      const pending = [...pool].filter(([s]) => !seen.has(s));
      let failed = "";
      async function worker() {
        while (
          pending.length &&
          boundary() === t &&
          now() >= blocked &&
          (rules.pump.enabled || rules.recovery.enabled)
        ) {
          const [s, a] = pending.shift();
          const delay = Math.max(0, next - now());
          next = now() + delay + spacing;
          if (delay) await sleep(delay);
          try {
            await scan(s, a, t);
          } catch (e) {
            failed = e.message;
          }
        }
      }
      await Promise.all(Array.from({ length: 8 }, worker));
      last = now();
      error = failed;
      retry = failed ? now() + 30000 : 0;
    } catch (e) {
      error = e.message;
      retry = now() + 30000;
    } finally {
      busy = false;
    }
  }
  function view(kind, page) {
    if (!Object.hasOwn(rules, kind)) throw Error("Tab không hợp lệ");
    const pages = Math.max(
      1,
      Math.ceil(
        sql("SELECT COUNT(DISTINCT t) n FROM basis_hits WHERE kind=?").get(kind)
          .n / 10,
      ),
    );
    const index = Math.min(pages, Math.max(1, parseInt(page) || 1));
    const rows = sql(
      "SELECT body FROM basis_hits WHERE kind=? AND t IN (SELECT DISTINCT t FROM basis_hits WHERE kind=? ORDER BY t DESC LIMIT 10 OFFSET ?) ORDER BY t DESC,s",
    )
      .all(kind, kind, 10 * (index - 1))
      .map((x) => JSON.parse(x.body));
    return {
      rule: rules[kind],
      rows,
      pages,
      index,
      total: pool.size,
      done: seen.size,
      connected: socket?.connected() || 0,
      last,
      error,
      busy,
      next: boundary() + M,
    };
  }
  async function chart(kind, s, t, current) {
    const row = sql(
      "SELECT chart FROM basis_hits WHERE kind=? AND t=? AND s=?",
    ).get(kind, t, s);
    if (!row) throw Error("Cảnh báo đã hết hạn");
    if (!current) return JSON.parse(row.chart);
    return linked(s, t, true);
  }
  async function linked(s, t, current) {
    if (!current) {
      const end = Math.floor(t / M) * M;
      const [f, i] = await Promise.all(
        ["f", "i"].map(async (side) => {
          const values = await candles(s, side, end, 101);
          // 5m and 10m past a quarter-hour: only use prices known at the trigger.
          if (end !== t) {
            const partial = await candles(s, side, t, 1, 300000);
            if (partial.at(-1)?.[0] !== t)
              throw Error("Thiếu dữ liệu tại tín hiệu.");
            values.push([end + M, partial.at(-1)[1]]);
          }
          return values;
        }),
      );
      const rows = merge(new Map(f), i);
      if (rows.at(-1)?.t !== Math.ceil(t / M) * M)
        throw Error("Thiếu dữ liệu tại tín hiệu.");
      return rows;
    }
    const end = boundary() + M;
    let cached = live.get(s);
    if (!cached || cached.end !== end || now() - cached.at >= 1800) {
      const job = Promise.all(
        ["f", "i"].map((side) => candles(s, side, end, 101)),
      ).then(([f, i]) => merge(new Map(f), i));
      cached = { end, at: now(), job };
      live.set(s, cached);
    }
    const rows = await cached.job;
    if (rows.at(-1)?.t !== end) throw Error("Đang chờ giá nến mới");
    return rows;
  }
  return { configure, tick, view, chart, linked };
}
