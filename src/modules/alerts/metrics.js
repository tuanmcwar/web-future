export const HOUR = 3600000,
  WEEK = 168 * HOUR;
export function metrics(s, k, rule) {
  const open = Number(k[1]),
    close = Number(k[4]),
    vol = Number(k[7]),
    buyVol = Number(k[10]);
  if (
    ![open, close, vol, buyVol].every(Number.isFinite) ||
    open <= 0 ||
    close <= 0 ||
    vol < 0 ||
    buyVol < 0 ||
    buyVol > vol ||
    [1, 4, 7, 10].some((i) => k[i] == null || k[i] === "")
  )
    throw Error("Nến không hợp lệ");
  const change = +(((close - open) * 100) / open).toFixed(10);
  if ((rule.direction === "up" ? change : -change) <= rule.threshold)
    return null;
  const buy = vol ? (100 * buyVol) / vol : null;
  return {
    s,
    open,
    close,
    vol,
    change,
    buy,
    sell: vol ? 100 - buy : null,
    dv: vol ? (100 * (2 * buyVol - vol)) / vol : null,
  };
}
