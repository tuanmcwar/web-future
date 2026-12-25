import { frames } from "../../shared/frames.js";
import { ratios } from "../analytics/transform.js";
import { ratioRequest, sources } from "../../exchanges/binance/ratio-api.js";

const periods = new Set(["5m", "15m", "30m", "1h", "4h"]);
const week = 7 * 86400000;
// Binance accepts at most 500 observations per request. Split by time,
// not by response length: gaps in any individual series must not shift the others.
export function ratioWindows(frame, target, now) {
  if (
    !periods.has(frame) ||
    !Number.isSafeInteger(target) ||
    target > now ||
    now - target > week
  )
    throw Error("Mốc tín hiệu hoặc khung thời gian không hợp lệ");
  const step = frames[frame],
    floor = (t) => Math.floor(t / step) * step;
  const start = Math.min(floor(target) - 10 * step, floor(now) - 29 * step);
  const windows = [];
  for (let end = now; end >= start;) {
    const begin = Math.max(start, floor(end) - 499 * step);
    windows.push({ startTime: begin, endTime: end });
    end = begin - 1;
  }
  return windows;
}
export function makeBasisRatios(get = ratioRequest, clock = Date.now) {
  const cache = new Map();
  async function batch(s, frame, source, range, recent, signal) {
    const q = new URLSearchParams({
      symbol: s,
      period: frame,
      limit: 500,
      ...range,
    });
    const path = "futures/data/" + source + "?" + q;
    const cached = cache.get(path);
    if (cached && cached.until > clock()) return cached.items;
    const data = await get(path, signal);
    if (!Array.isArray(data)) throw Error("Dữ liệu Binance không hợp lệ");
    const items = data.filter(
      (x) =>
        x.symbol === s &&
        Number(x.timestamp) >= range.startTime &&
        Number(x.timestamp) <= range.endTime,
    );
    if (!recent && items.length) {
      if (cache.size >= 96) cache.delete(cache.keys().next().value);
      cache.set(path, { until: clock() + 900000, items });
    }
    return items;
  }
  return async function load(s, frame, target, signal) {
    const now = clock(),
      ranges = ratioWindows(frame, target, now);
    const lists = sources.map(() => []);
    let partial = false,
      lastError;
    for (const [j, range] of ranges.entries()) {
      signal?.throwIfAborted();
      const results = await Promise.allSettled(
        sources.map((name) => batch(s, frame, name, range, j === 0, signal)),
      );
      signal?.throwIfAborted();
      results.forEach((v, i) => {
        if (v.status === "fulfilled") lists[i].push(...v.value);
        else {
          partial = true;
          lastError = v.reason;
        }
      });
      if (results.every((r) => r.status === "rejected")) break;
    }
    if (!lists.some((x) => x.length) && lastError) throw lastError;
    const { rows } = ratios(lists, Infinity);
    const match = rows.find((x) => x.t <= target);
    return {
      rows,
      partial: partial || lists.some((x) => !x.length),
      signalTime: match?.t ?? null,
    };
  };
}
