export const defaults = {
  maker: 0.02,
  taker: 0.05,
  notifyEntry: true,
  notifyTP: true,
  notifySL: true,
  notifyClose: false,
  marginMode: "CROSS",
  tpType: "Limit",
  slType: "Market",
  margin: 10,
  leverage: 20,
  tp: 5,
  sl: 10,
  maxMargin: 100,
  maxTrades: 5,
  minutes: 75,
  confirm: true,
  telegram: false,
};
export function settings(v) {
  const out = {};
  for (const [k, limit] of Object.entries({
    margin: 1e7,
    maxMargin: 1e7,
    maxTrades: 100,
    leverage: 125,
    tp: 99.99,
    sl: 99.99,
    minutes: 10080,
  })) {
    const x = v?.[k];
    if (
      !Number.isFinite(x) ||
      x <= 0 ||
      x > limit ||
      (["maxTrades", "leverage", "minutes"].includes(k) && !Number.isInteger(x))
    )
      throw Error("Kiểm tra giới hạn và các giá trị nhập.");
    out[k] = x;
  }
  if (out.margin > out.maxMargin) throw Error("Ký quỹ vượt giới hạn mỗi lệnh.");
  for (const k of ["confirm", "telegram"]) {
    if (typeof v[k] !== "boolean") throw Error("Tùy chọn không hợp lệ.");
    out[k] = v[k];
  }
  for (const [key, allowed] of Object.entries({
    marginMode: ["CROSS", "ISOLATED"],
    tpType: ["Market", "Limit"],
    slType: ["Market", "Limit"],
  })) {
    out[key] = v[key] ?? defaults[key];
    if (!allowed.includes(out[key]))
      throw Error("Chế độ giao dịch không hợp lệ.");
  }
  for (const k of ["maker", "taker"]) {
    const x = v[k] ?? defaults[k];
    if (!Number.isFinite(x) || x < 0 || x > 1)
      throw Error("Phí mô phỏng phải từ 0 đến 1%.");
    out[k] = x;
  }
  for (const k of ["notifyEntry", "notifyTP", "notifySL", "notifyClose"]) {
    out[k] = v[k] ?? defaults[k];
    if (typeof out[k] !== "boolean")
      throw Error("Tùy chọn thông báo không hợp lệ.");
  }
  return out;
}
export function plan(side, price, form) {
  const { margin, leverage, tp, sl } = form;
  const notional = margin * leverage;
  const take = target(price, side, "tp", tp, false),
    stop = target(price, side, "sl", sl, false);
  if (
    ![price, margin, leverage, tp, sl, notional, notional / price].every(
      (x) => Number.isFinite(x) && x > 0,
    ) ||
    !Number.isInteger(leverage) ||
    leverage > 125 ||
    !take.valid ||
    !stop.valid
  )
    return null;
  return {
    side,
    entry: price,
    margin,
    leverage,
    notional,
    qty: notional / price,
    tp: take.price,
    sl: stop.price,
    tpType: form.tpType ?? defaults.tpType,
    slType: form.slType ?? defaults.slType,
    marginMode: form.marginMode ?? defaults.marginMode,
    tpPct: tp,
    slPct: sl,
  };
}
export const price = (n) =>
  Number.isFinite(n)
    ? n.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: n >= 100 ? 2 : 10,
      })
    : "—";
export const money = (n) =>
  Number.isFinite(n)
    ? n.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : "—";
export const time = (t) =>
  new Date(t).toLocaleTimeString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
export const boundary = (t) => Math.floor(t / 900000) * 900000;

// TP and SL percentages refer to price movement from entry, independent of leverage.
export function target(entry, side, key, value, byPrice) {
  const sign = (side === "LONG" ? 1 : -1) * (key === "tp" ? 1 : -1);
  if (value === "" || !Number.isFinite(+value))
    return { pct: "", price: "", valid: false };
  const pct = byPrice ? ((sign * (+value - entry)) / entry) * 100 : +value;
  const price = byPrice ? +value : entry * (1 + (sign * pct) / 100);
  return {
    price,
    pct,
    valid:
      Number.isFinite(price) &&
      price > 0 &&
      pct > 0 &&
      pct < 100 &&
      price !== entry,
  };
}
