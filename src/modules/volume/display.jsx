import { compactAmount } from "../../shared/format.js";
import React from "react";
import logos from "./volume-icons.js";

const usd = (n) => (n == null ? "—" : "$" + compactAmount.format(n));
const pct = (n, p = 2) =>
  n == null ? "—" : (n > 0 ? "+" : "") + n.toFixed(p) + "%";
const tone = (n) => (n == null || !n ? "" : n > 0 ? "vu" : "vd");
const time = (t) =>
  new Date(t).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
const logo = (r) => <img width="19" height="19" alt="" src={logos[r.id]} />;
const sum = (a) => a.reduce((s, r) => s + (r.value || 0), 0);

export { usd, pct, tone, logo, sum, time };
