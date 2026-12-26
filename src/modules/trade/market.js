import { request } from "../../exchanges/binance/feed.js";
import { toBar, chartSteps } from "../alerts/chart-values.js";
import { boundary } from "./model.js";
export async function market(s, frame, selected, limit, get = request) {
  if (
    !Object.hasOwn(chartSteps, frame) ||
    !Number.isSafeInteger(selected) ||
    selected <= 0
  )
    throw Error("Khung hoặc mốc không hợp lệ.");
  const anchor = boundary(selected);
  async function load(interval, count, end) {
    const q = new URLSearchParams({ symbol: s, interval, limit: count });
    if (end) q.set("endTime", end);
    const rows = await get("klines?" + q);
    if (!Array.isArray(rows) || !rows.length) throw Error("Thiếu nến Binance.");
    const bars = rows.map((k) => toBar(k, chartSteps[interval]));
    if (bars.some((b, i) => !b || (i && b.time <= bars[i - 1].time)))
      throw Error("Nến không hợp lệ.");
    return bars;
  }
  const bars = await load(frame, limit);
  if (limit === 2) return { bars };
  const find = (b) => b.time * 1000 === anchor - 900000;
  const ref =
    (frame === "15m" && bars.find(find)) ||
    (await load("15m", 1, anchor - 1)).find(find);
  return { bars, anchor, close: ref?.close ?? null };
}
