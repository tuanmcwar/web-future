const date = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const when = (t) => date.format(t).replace(",", "");
const clock = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const n = (x) =>
  x.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const value = (x) => x.toLocaleString("en-US", { maximumFractionDigits: 12 });
const tone = (x) => (x > 0 ? "green" : x < 0 ? "red" : "");
const signed = (x) => (x == null ? "—" : (x > 0 ? "+" : "") + n(x));
const labels = [
  "Toàn thị trường · Tài khoản",
  "Top Trader · Tài khoản",
  "Top Trader · Vị thế",
];

export { when, n, value, tone, signed, labels, clock };
