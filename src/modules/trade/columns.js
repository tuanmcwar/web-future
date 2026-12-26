const labels = [
  "Cặp",
  "Hướng",
  "Entry",
  "Ký quỹ",
  "Số lượng",
  "TP / SL",
  "Giá đóng",
  "Mark Price",
  "PnL (USDT)",
  "Funding %",
  "Funding & Phí (USDT)",
  "PnL Tổng (USDT)",
  "Trạng thái",
  "Thao tác",
];
const hidden = [[6, 11], [6, 7, 8, 10, 11], [7, 9, 13], [11]];
export function columns(tab) {
  return labels
    .map((title, i) => ({ title, i }))
    .filter(({ i }) => !hidden[tab].includes(i));
}
export function total(p) {
  if (
    p.status !== 2 ||
    ![p.pnl, p.funding, p.fees].every(Number.isFinite) ||
    (p.fundingDue != null && p.fundingDue <= p.closedAt)
  )
    return null;
  return p.pnl + p.funding - p.fees;
}
