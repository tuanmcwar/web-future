export const TTL = 12 * 3600000,
  INTERVAL = 900000;
export function symbolOf(input) {
  let s = String(input).trim().toUpperCase().replace(/\.P$/, "");
  if (!/^[\p{L}0-9]{1,32}$/u.test(s)) throw Error("Mã coin không hợp lệ");
  return s.endsWith("USDT") ? s : s + "USDT";
}
