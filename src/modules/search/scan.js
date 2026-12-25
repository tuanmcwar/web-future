import { criteria, intervals, decision } from "./filter.js";
import {
  ratioRequest,
  sources,
  cooldown,
} from "../../exchanges/binance/ratio-api.js";
import { request } from "../../exchanges/binance/feed.js";
import { setTimeout as pause } from "node:timers/promises";

export function pairAt(items, s, t) {
  const row = items.find((r) => r.symbol === s && Number(r.timestamp) === t);
  if (!row) return null;
  const pair = {};
  for (const side of ["long", "short"]) {
    const v = row[side + "Account"];
    if (v == null || v === "" || !(+v >= 0 && +v <= 1)) return null;
    pair[side] = Number((+v * 100).toFixed(8));
  }
  return Math.abs(pair.long + pair.short - 100) < 0.1 ? pair : null;
}
export function universe(items) {
  return [
    ...new Set(
      items
        .filter(
          (x) =>
            x.status === "TRADING" &&
            x.contractType === "PERPETUAL" &&
            x.quoteAsset === "USDT",
        )
        .map((x) => x.symbol),
    ),
  ].sort();
}
const memory = new Map();
async function read(s, i, f, signal) {
  const { frame, target } = f,
    key = [s, i, frame, target].join("/");
  if (memory.has(key)) return memory.get(key);
  const query = new URLSearchParams({
    symbol: s,
    period: frame,
    startTime: target - intervals[frame],
    endTime: target,
    limit: 3,
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const list = await ratioRequest(
        "futures/data/" + sources[i] + "?" + query,
        signal,
      );
      const val = pairAt(list, s, target);
      if (val) {
        if (memory.size >= 12000) memory.delete(memory.keys().next().value);
        memory.set(key, val);
        return val;
      }
      if (Date.now() - target > 120000) return null;
    } catch (e) {
      signal.throwIfAborted();
      if (attempt) throw e;
    }
    await pause(1200, undefined, { signal });
  }
  return null;
}
export function scanner(
  db,
  {
    markets = async () => universe((await request("exchangeInfo")).symbols),
    get = read,
  } = {},
) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS last_search(id INTEGER PRIMARY KEY, body TEXT NOT NULL)",
  );
  let result = JSON.parse(
    db.prepare("SELECT body FROM last_search WHERE id=1").get()?.body || "null",
  );
  let job = null,
    controller = null;
  const status = () => ({
    job: job ? { ...job, blocked: cooldown() } : null,
    result,
  });
  async function run(j, signal) {
    const symbols = await markets();
    signal.throwIfAborted();
    if (!symbols.length) throw Error("Không lấy được danh sách hợp đồng USDT");
    j.total = symbols.length;
    const f = j.filter,
      rows = [],
      unknown = [],
      errors = [];
    let next = 0;
    const order = [0, 1, 2].sort(
      (a, b) => Number(f.rules[b].enabled) - Number(f.rules[a].enabled),
    );
    async function worker() {
      while (next < symbols.length) {
        signal.throwIfAborted();
        const s = symbols[next++],
          values = [null, null, null];
        let failed = false;
        for (const i of order) {
          signal.throwIfAborted();
          try {
            values[i] = await get(s, i, f, signal);
          } catch (e) {
            signal.throwIfAborted();
            failed = true;
            j.lastError = e.message;
          }
          // Skip remaining requests only when no further criterion can change a rejection.
          if (decision(f, values) === "rejected") break;
        }
        signal.throwIfAborted();
        const verdict = decision(f, values);
        if (verdict === "matched") rows.push({ s, values });
        if (verdict === "missing") unknown.push(s);
        if (failed) errors.push(s);
        j[verdict]++;
        j.done++;
        j.errors = errors.length;
        if (errors.length >= 12 && j.done === errors.length)
          throw Error("Binance liên tục báo lỗi. " + j.lastError);
      }
    }
    await Promise.all(Array.from({ length: 5 }, worker));
    signal.throwIfAborted();
    if (!j.matched && !j.rejected)
      throw Error(
        "Không có dữ liệu đúng mốc đã chọn. Hãy thử lại sau hoặc đổi mốc.",
      );
    const saved = {
      filter: f,
      rows: rows.sort((a, b) => a.s.localeCompare(b.s)),
      unknown,
      errors,
      total: j.total,
      rejected: j.rejected,
      at: Date.now(),
    };
    db.prepare("INSERT OR REPLACE INTO last_search VALUES(1,?)").run(
      JSON.stringify(saved),
    );
    result = saved;
  }
  function start(input) {
    if (job?.running) throw Error("Đang có lượt quét khác");
    const filter = criteria(input, Date.now());
    const j = (job = {
      filter,
      started: Date.now(),
      running: true,
      matched: 0,
      missing: 0,
      rejected: 0,
      total: 0,
      done: 0,
      errors: 0,
    });
    const c = (controller = new AbortController());
    run(j, c.signal)
      .catch((e) => {
        j.error = c.signal.aborted ? "Đã dừng quét" : e.message;
        c.abort();
      })
      .finally(() => {
        j.running = false;
      });
    return status();
  }
  return {
    start,
    status,
    stop() {
      if (job?.running) controller.abort();
      return status();
    },
  };
}
