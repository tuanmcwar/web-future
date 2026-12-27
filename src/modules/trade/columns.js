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
  "Thời gian mở",
  "Thời gian đóng",
];
const visible = [
  [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 12, 13],
  [0, 1, 2, 3, 4, 5, 9, 12, 13],
  [0, 1, 2, 4, 6, 14, 15, 8, 10, 11, 12],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13],
];
export function columns(tab) {
  return visible[tab].map((i) => ({ title: labels[i], i }));
}

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
  day: "2-digit",
  month: "2-digit",
});
const validTime = (t) => Number.isSafeInteger(t) && t > 0 && t <= 8640000000000000;
export function positionTime(t) {
  if (!validTime(t)) return "—";
  const { hour, minute, day, month } = Object.fromEntries(
    clock.formatToParts(t).map(({ type, value }) => [type, value]),
  );
  return `${hour}:${minute} ${day}/${month}`;
}
export function holdingTime(start, end) {
  if (!validTime(start) || !validTime(end) || end < start) return null;
  const minutes = Math.floor((end - start) / 60000);
  return [Math.floor(minutes / 60), minutes % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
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
