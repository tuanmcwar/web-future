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
  return { time: t / 1000, open, high, low, close };
}
