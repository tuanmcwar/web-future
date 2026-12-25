const fmt = (n, k = 2) =>
  n == null
    ? "—"
    : n.toLocaleString("en-US", {
        maximumFractionDigits: k,
        minimumFractionDigits: k,
      });
const price = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 12 });
const percent = (n) => (n == null ? "—" : (n > 0 ? "+" : "") + fmt(n) + "%");
const stamp = (t) =>
  new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  })
    .formatToParts(t)
    .reduce((o, p) => ({ ...o, [p.type]: p.value }), {});
function time(t) {
  const { day, month, hour, minute, second } = stamp(t);
  return day + "/" + month + " " + hour + ":" + minute + ":" + second + " VN";
}

export { fmt, price, percent, stamp, time };
