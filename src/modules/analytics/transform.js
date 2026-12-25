const periods = new Set(["5m", "15m", "30m", "1h", "4h"]);
function num(x) {
  if (x == null || x === "" || !Number.isFinite(+x))
    throw Error("Dữ liệu Binance không hợp lệ");
  return +x;
}
export function flow(candles, now) {
  if (!Array.isArray(candles) || !candles.length)
    throw Error("Chưa có dữ liệu nến");
  const sorted = [...candles].sort((a, b) => a[0] - b[0]);
  // Anchor on at most 100 completed bars, followed by the forming bar.
  const hasLive = num(sorted.at(-1)[6]) >= now;
  const window = sorted.slice(hasLive ? -101 : -100);
  let cvd = 0;
  const rows = window.map((k) => {
    const t = num(k[0]),
      close = num(k[6]),
      price = num(k[4]),
      volume = num(k[7]),
      buy = num(k[10]);
    if (buy < 0 || buy > volume) throw Error("Volume không hợp lệ");
    const sell = volume - buy,
      delta = buy - sell;
    cvd += delta;
    return {
      t,
      price,
      live: close >= now,
      volume,
      buy,
      sell,
      delta,
      pct: volume ? (100 * delta) / volume : null,
      cvd,
    };
  });
  return { start: rows[0].t, rows: rows.reverse() };
}
export function ratios(lists, limit = 30) {
  const times = new Map();
  lists.forEach((list, i) => {
    for (const item of list) {
      const t = num(item.timestamp),
        long = num(item.longAccount),
        short = num(item.shortAccount);
      if (long < 0 || short < 0 || long > 1 || short > 1 || long + short === 0)
        continue;
      if (!times.has(t)) times.set(t, { t, values: [null, null, null] });
      times.get(t).values[i] = { long: long * 100, short: short * 100 };
    }
  });
  const rows = [...times.values()].sort((a, b) => b.t - a.t).slice(0, limit);
  if (!rows.length) throw Error("Chưa có dữ liệu Long/Short");
  return { rows };
}

export { periods };
