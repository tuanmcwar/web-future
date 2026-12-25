import { numberOrNull as num } from "../../exchanges/candles.js";
export const step = 900000;
export function periods(rows, end) {
  const map = new Map(rows.map(([t, v]) => [+t, num(v)]));
  function sum(n, offset) {
    let total = 0;
    for (let i = 1; i <= n; i++) {
      const v = map.get(end - (offset + i) * step);
      if (v == null || v < 0) return null;
      total += v;
    }
    return total;
  }
  return Object.fromEntries(
    [1, 4, 12, 24].map((h) => [h, [sum(h * 4, 0), sum(h * 4, h * 4)]]),
  );
}
