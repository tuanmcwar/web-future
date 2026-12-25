import {
  vietnamIso as vn,
  compactAmount as volume,
} from "../../shared/format.js";
const clock = (t) => vn(t).slice(11, 19);
const day = (t) => vn(t).slice(0, 10).split("-").reverse().join("/");
const signed = (x, digits = 2) => {
  if (x == null) return "—";
  const rounded = Number(x.toFixed(digits));
  return (rounded > 0 ? "+" : "") + rounded.toFixed(digits) + "%";
};
export { signed, volume, clock, day };
