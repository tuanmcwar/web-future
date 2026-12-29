import { exchange } from "../modules/trade/real-api.js";

// Share concurrent public requests without mixing demo and live quotes.
export function fundingReader(api = exchange, clock = Date.now) {
  const cache = new Map();
  return async (symbol, mode) => {
    const key = mode + ":" + symbol,
      now = clock();
    for (const [id, item] of cache) if (item.until <= now) cache.delete(id);
    if (!cache.has(key)) {
      const item = { until: now + 15000 };
      item.task = api({}, mode)("v1/premiumIndex", { symbol }, "GET", false)
        .then((q) => {
          const rate = Number(q.lastFundingRate),
            due = Number(q.nextFundingTime);
          if (
            q.symbol !== symbol ||
            !String(q.lastFundingRate ?? "").trim() ||
            !Number.isFinite(rate) ||
            !Number.isSafeInteger(due) ||
            due <= clock()
          )
            throw Error("Funding chưa cập nhật");
          item.until = Math.min(item.until, due);
          return { rate, due };
        })
        .catch((error) => {
          cache.delete(key);
          throw error;
        });
      cache.set(key, item);
    }
    const value = await cache.get(key).task;
    return { ...value, now: clock() };
  };
}
