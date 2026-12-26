export function cash(p) {
  return (p.pnl || 0) + (p.funding || 0) - (p.fees || 0);
}
export function signedCost(n) {
  if (!Number.isFinite(n)) return "—";
  return (
    (n > 0 ? "+" : "") +
    n.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6,
    })
  );
}
export function charge(p, exit = false) {
  const type = exit ? p[p.reason + "Type"] : p.type;
  const rate = type === "Limit" ? p.maker : p.taker;
  if (!Number.isFinite(rate)) return null;
  return ((exit ? p.exit : p.entry) * p.qty * rate) / 100;
}
export function remaining(next, now) {
  if (!Number.isFinite(next) || next <= 0) return "—";
  const s = Math.max(0, Math.ceil((next - now) / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function settle(p, history, end) {
  let total = p.funding ?? 0,
    cursor = p.fundingCursor ?? p.filledAt;
  for (const row of history) {
    const t = Number(row.fundingTime);
    if (
      !Number.isSafeInteger(t) ||
      !row.markPrice ||
      !(+row.markPrice > 0) ||
      row.fundingRate == null ||
      row.fundingRate === "" ||
      !Number.isFinite(+row.fundingRate)
    )
      throw Error("Thiếu dữ liệu Funding");
    if (t <= cursor || t > end) continue;
    total +=
      (p.side === "LONG" ? -1 : 1) *
      p.qty *
      Number(row.markPrice) *
      Number(row.fundingRate);
    cursor = t;
  }
  return { funding: total, fundingCursor: cursor };
}
