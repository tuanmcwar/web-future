import { binanceJson } from "../../exchanges/binance/rest.js";
import { periods, flow, ratios } from "./transform.js";
import { sources, ratioRequest } from "../../exchanges/binance/ratio-api.js";

const cache = new Map();
let blocked = 0;
async function load(path) {
  if (Date.now() < blocked)
    throw Error("Binance đang giới hạn truy vấn. Vui lòng chờ.");
  return binanceJson(path, AbortSignal.timeout(11000), (r) => {
    if (!r.ok) {
      if ([429, 418].includes(r.status))
        blocked =
          Date.now() + 1000 * (Number(r.headers.get("retry-after")) || 120);
    }
  });
}
export function analytics(s, kind, interval, end = 0) {
  if (!periods.has(interval) || !["flow", "ratio"].includes(kind))
    throw Error("Khung thời gian hoặc tab không hợp lệ");
  const key = [s, kind, interval, end].join("/");
  const now = Date.now();
  for (const [k, v] of cache) if (v.until <= now) cache.delete(k);
  if (cache.has(key)) return cache.get(key).promise;
  const symbol = encodeURIComponent(s);
  const entry = { until: Infinity };
  entry.promise = (async () => {
    if (kind === "flow") {
      const candles = await load(
        "fapi/v1/klines?symbol=" +
          symbol +
          "&interval=" +
          interval +
          "&limit=101",
      );
      const at = Date.now();
      return { ...flow(candles, at), at };
    }
    const all = await Promise.allSettled(
      sources.map((name) =>
        ratioRequest(
          "futures/data/" +
            name +
            "?symbol=" +
            symbol +
            "&period=" +
            interval +
            "&limit=30" +
            (end ? "&endTime=" + end : ""),
        ),
      ),
    );
    if (all.every((a) => a.status === "rejected")) throw all[0].reason;
    return {
      ...ratios(all.map((a) => a.value || [])),
      at: Date.now(),
      partial: all.some((a) => a.status === "rejected"),
    };
  })().then(
    (data) => {
      entry.until = Date.now() + (kind === "flow" ? 4000 : 25000);
      return data;
    },
    (err) => {
      cache.delete(key);
      throw err;
    },
  );
  cache.set(key, entry);
  return entry.promise;
}
