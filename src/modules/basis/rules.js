export const M = 900000,
  WEEK = 604800000;
const defaults = {
  pump: { enabled: true, up: true, down: true, positive: 5, negative: 5 },
  recovery: {
    enabled: true,
    trigger: -2,
    count: 2,
    recover: -2,
    lookback: 20,
    rise: 3,
  },
};
const round = (x) => Number(x.toFixed(10));
export function validateRule(kind, input) {
  const r = {};
  if (!Object.hasOwn(defaults, kind)) throw Error("Tab không hợp lệ");
  for (const [key, v] of Object.entries(defaults[kind])) {
    const n = input?.[key];
    if (typeof n !== typeof v || (typeof v === "number" && !Number.isFinite(n)))
      throw Error("Kiểm tra lại thông số");
    r[key] = n;
  }
  if (kind === "pump") {
    if (!(r.up || r.down) || r.positive <= 0 || r.negative <= 0)
      throw Error("Chọn hướng và nhập ngưỡng dương");
  } else if (!(
    r.trigger < 0 &&
    r.trigger >= -100 &&
    r.recover >= r.trigger &&
    r.recover < 0 &&
    r.rise >= 0 &&
    Number.isInteger(r.count) &&
    r.count >= 1 &&
    r.count <= 100 &&
    Number.isInteger(r.lookback) &&
    r.lookback >= 2 &&
    r.lookback <= 100
  ))
    throw Error(
      "Kiểm tra số nến (tối đa 100), mức tăng ≥ 0 và ngưỡng kích hoạt ≤ hồi phục < 0",
    );
  return r;
}
export function merge(f, i) {
  const map = new Map(i);
  return [...f]
    .sort(([a], [b]) => a - b)
    .flatMap(([t, p]) => {
      const q = map.get(t);
      return p > 0 && q > 0 && Number.isFinite(p) && Number.isFinite(q)
        ? [{ t, f: p, i: q, b: round(((p - q) * 100) / q) }]
        : [];
    });
}
// Only the contiguous suffix ending at the alert can qualify.
export function signal(kind, r, rows) {
  const x = rows.at(-1),
    p = rows.at(-2);
  if (!r.enabled || !p || x.t - p.t !== M) return;
  const delta = round(x.b - p.b),
    base = { before: p.b, b: x.b, delta };
  if (kind === "pump") {
    if (
      (r.up && p.b > 0 && x.b > 0 && delta >= r.positive) ||
      (r.down && p.b < 0 && x.b < 0 && delta <= -r.negative)
    )
      return base;
    return;
  }
  if (x.b <= r.recover || x.b > 0) return;
  let count = 0,
    min = Infinity;
  for (let j = rows.length - 2; j >= 0; j--) {
    const y = rows[j];
    if (y.t + M !== rows[j + 1].t || y.b > r.trigger) break;
    count++;
    min = Math.min(min, y.b);
  }
  if (count < r.count || rows.length < r.lookback) return;
  const win = rows.slice(-r.lookback);
  if (x.t - win[0].t !== (r.lookback - 1) * M) return;
  const low = win.reduce((a, b) => (a.f <= b.f ? a : b));
  const rise = round(((x.f - low.f) * 100) / low.f);
  if (rise >= r.rise)
    return { ...base, count, min, rise, low: low.f, lowTime: low.t };
}

export { defaults };
