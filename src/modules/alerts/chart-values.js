export const chartSteps = Object.freeze({
  "1m": 60000,
  "5m": 300000,
  "15m": 900000,
  "1h": 3600000,
  "4h": 14400000,
});
export function toBar(k, step) {
  const [t, open, high, low, close] = k.slice(0, 5).map(Number);
  if (
    ![t, open, high, low, close].every(Number.isFinite) ||
    t % step !== 0 ||
    low <= 0 ||
    high < Math.max(open, close) ||
    low > Math.min(open, close)
  )
    return null;
  const volume = k[7];
  return {
    time: t / 1000,
    open,
    high,
    low,
    close,
    ...(volume != null &&
    volume !== "" &&
    Number.isFinite(+volume) &&
    +volume >= 0
      ? { volume: +volume }
      : {}),
  };
}

export const MAX_BARS = 1000;
export function combineBars(current, incoming) {
  const byTime = new Map(current.map((b) => [b.time, b]));
  for (const b of incoming) byTime.set(b.time, b);
  return [...byTime.values()].sort((a, b) => a.time - b.time).slice(-MAX_BARS);
}
export function signalIndex(bars, signalTime, step) {
  const open = Math.floor(signalTime / step) * step;
  const index = bars.findIndex((b) => b.time === open / 1000);
  if (index >= 0) return index + (signalTime - open) / step;
  if (bars.length && bars.at(-1).time * 1000 + step === signalTime)
    return bars.length;
  return null;
}
export function closeChange(bar, prev) {
  return prev?.close > 0 ? (100 * (bar.close - prev.close)) / prev.close : null;
}
export function measureValues(bars, a, b) {
  const start = bars.findIndex((v) => v.time === a.time),
    end = bars.findIndex((v) => v.time === b.time);
  if (start < 0 || end < 0 || a.price <= 0) return null;
  const count = Math.abs(end - start);
  const segment = bars.slice(
    Math.min(start, end),
    Math.max(start, end) + (count ? 0 : 1),
  );
  const volume = segment.every((v) => v.volume != null)
    ? segment.reduce((n, v) => n + v.volume, 0)
    : null;
  return {
    start,
    end,
    count,
    seconds: Math.abs(b.time - a.time),
    volume,
    delta: b.price - a.price,
    percent: (100 * (b.price - a.price)) / a.price,
  };
}
export function duration(seconds) {
  const m = Math.floor(seconds / 60);
  return (
    [
      m >= 1440 ? Math.floor(m / 1440) + "d" : "",
      m % 1440 >= 60 ? Math.floor((m % 1440) / 60) + "h" : "",
      m % 60 ? (m % 60) + "m" : "",
    ]
      .filter(Boolean)
      .join(" ") || "0m"
  );
}
