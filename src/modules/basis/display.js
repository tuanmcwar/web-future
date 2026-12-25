import { vietnamIso as stamp } from "../../shared/format.js";

const titles = { recovery: "Basis Recovery", pump: "Basis Pump" };
const fields = {
  pump: { positive: "Pump dương (pp)", negative: "Pump âm (pp)" },
  recovery: {
    trigger: "Basis kích hoạt (%)",
    count: "Số nến liên tục",
    recover: "Basis hồi phục (%)",
    lookback: "Số nến tìm đáy",
    rise: "Tăng từ đáy (%)",
  },
};
const clock = (t) => stamp(t).slice(11, 16),
  date = (t) =>
    stamp(t).slice(8, 10) + "/" + stamp(t).slice(5, 7) + " · " + clock(t);
const fmt = (x, u = "%") => (x > 0 ? "+" : "") + x.toFixed(2) + u;
const price = (x) => Number(x.toPrecision(8)).toString();
const M = 900000;
async function read(url, body) {
  const res = await fetch(
    url,
    body
      ? {
          method: "POST",
          headers: { "X-Dashboard": "1" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Không tải được dữ liệu");
  return data;
}
function metrics(x) {
  const p = x.kind === "pump",
    color = p && x.delta < 0 ? "red" : "green";
  return [
    ...(p
      ? []
      : [
          ["Số nến liên tục", x.count],
          ["Basis thấp nhất", fmt(x.min), "red"],
        ]),
    ["Basis trước", fmt(x.before)],
    ["Basis tại tín hiệu", fmt(x.b), color],
    p
      ? ["Δ Basis", fmt(x.delta, " pp"), color]
      : ["Tăng từ đáy", fmt(x.rise), "green"],
  ];
}

export { titles, fields, clock, date, read, metrics, fmt, price, M };
