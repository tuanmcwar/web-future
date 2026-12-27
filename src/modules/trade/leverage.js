export function allows(tiers, margin, leverage) {
  const amount = margin * leverage;
  return (
    Number.isInteger(leverage) &&
    leverage > 0 &&
    leverage <= 125 &&
    amount > 0 &&
    tiers.some((t) => amount >= t.floor && amount < t.cap && leverage <= t.max)
  );
}
export function maximum(tiers, margin) {
  for (let x = 125; x >= 1; x--) if (allows(tiers, margin, x)) return x;
  return 0;
}
export async function brackets(call, symbol) {
  const result = await call("v1/leverageBracket", { symbol });
  const raw = (Array.isArray(result) ? result : [result]).find(
    (r) => r?.symbol === symbol,
  )?.brackets;
  const error = "Chưa xác minh được giới hạn đòn bẩy " + symbol + ".";
  if (!Array.isArray(raw) || !raw.length) throw Error(error);
  return raw.map((t) => {
    const floor = Number(t.notionalFloor),
      cap = Number(t.notionalCap),
      max = Number(t.initialLeverage);
    if (
      !(
        t.notionalFloor != null &&
        floor >= 0 &&
        Number.isFinite(cap) &&
        cap > floor &&
        Number.isInteger(max) &&
        max > 0
      )
    )
      throw Error(error);
    return { floor, cap, max };
  });
}
