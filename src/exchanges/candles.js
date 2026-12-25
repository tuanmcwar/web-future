export function quoteCandles(list, index) {
  return Array.isArray(list)
    ? list.filter(Array.isArray).map((row) => [row[0], row[index]])
    : [];
}
export function numberOrNull(value) {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim()))
    return null;
  return Number.isFinite(Number(value)) ? Number(value) : null;
}
export function scale(value, factor) {
  const n = numberOrNull(value);
  return n === null ? null : n * factor;
}
