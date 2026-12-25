export const intervals = {
  "5m": 300000,
  "15m": 900000,
  "30m": 1800000,
  "1h": 3600000,
  "4h": 14400000,
};
export const names = [
  "Toàn thị trường · Tài khoản",
  "Top Trader · Tài khoản",
  "Top Trader · Vị thế",
];
export const defaults = () => ({
  frame: "15m",
  mode: "AND",
  latest: true,
  rules: names.map(() => ({ enabled: true, side: "long", op: ">", value: 55 })),
});
export function boundary(frame, now) {
  const step = intervals[frame];
  return Math.floor(now / step) * step;
}
export function criteria(input, now) {
  if (
    !input ||
    !Object.hasOwn(intervals, input.frame) ||
    !["AND", "OR"].includes(input.mode) ||
    typeof input.latest !== "boolean" ||
    !Array.isArray(input.rules) ||
    input.rules.length !== 3
  )
    throw Error("Bộ lọc không hợp lệ");
  const { frame, mode, latest } = input;
  const rules = input.rules.map(({ enabled, side, op, value }) => {
    if (
      typeof enabled !== "boolean" ||
      !["long", "short"].includes(side) ||
      ![">", ">=", "<", "<="].includes(op) ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > 100
    )
      throw Error("Nhập ngưỡng từ 0 đến 100%");
    return { enabled, side, op, value };
  });
  if (!rules.some((r) => r.enabled))
    throw Error("Hãy chọn ít nhất một tiêu chí");
  const target = latest ? boundary(frame, now) : input.target;
  if (
    !Number.isSafeInteger(target) ||
    target > now ||
    target <= now - 30 * 86400000 ||
    target % intervals[frame] !== 0
  )
    throw Error(
      "Chọn mốc đã đóng trong 30 ngày gần nhất, đúng khung giờ Binance",
    );
  return { frame, mode, latest, target, rules };
}
export function hit(rule, pair) {
  if (!rule.enabled || !pair) return false;
  const a = pair[rule.side],
    b = rule.value;
  return rule.op === ">"
    ? a > b
    : rule.op === "<"
      ? a < b
      : rule.op === ">="
        ? a >= b
        : a <= b;
}
// Three possible outcomes. A missing source never becomes a fabricated zero.
export function decision(filter, values) {
  let missing = false;
  for (let i = 0; i < 3; i++) {
    const rule = filter.rules[i];
    if (!rule.enabled) continue;
    if (!values[i]) {
      missing = true;
      continue;
    }
    const ok = hit(rule, values[i]);
    if (filter.mode === "AND" && !ok) return "rejected";
    if (filter.mode === "OR" && ok) return "matched";
  }
  return missing ? "missing" : filter.mode === "AND" ? "matched" : "rejected";
}
