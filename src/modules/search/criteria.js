import { vietnamIso } from "../../shared/format.js";

const local = (t) => vietnamIso(t).slice(0, 16);
const vn = (t) => {
  const v = local(t);
  return (
    v.slice(8, 10) +
    "/" +
    v.slice(5, 7) +
    "/" +
    v.slice(0, 4) +
    " · " +
    v.slice(-5)
  );
};
const signs = { ">": ">", ">=": "≥", "<": "<", "<=": "≤" };
const fmt = (x) => x.toFixed(2) + "%";
const titles = ["Toàn thị trường", "Top · Tài khoản", "Top · Vị thế"];
const savedKey = "ratioSearch.v1";
async function json(path, options) {
  const r = await fetch(path, options);
  const o = await r.json();
  if (!r.ok) throw Error(o.error || "Lỗi máy chủ");
  return o;
}

export { json, vn, signs, fmt, titles, local, savedKey };
