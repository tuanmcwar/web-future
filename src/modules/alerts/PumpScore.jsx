import React from "react";
import { pumpScore } from "../../shared/pump-score.js";
import { clock, day } from "./format.js";
import "./pump-score.css";

const pct = (n) => (Number.isFinite(n) ? n.toFixed(2) + "%" : "—");
export function RatioPair({ pair }) {
  if (!pair) return <span title="Chưa có tỷ lệ tại thời điểm cảnh báo">—</span>;
  return (
    <span className="ratio-pair" title="Long / Short">
      <span
        className="green"
        style={{ fontWeight: pair.long > 60 ? 700 : 400 }}
      >
        {pct(pair.long)}
      </span>
      <span className="divider"> / </span>
      <span className="red" style={{ fontWeight: pair.short > 60 ? 700 : 400 }}>
        {pct(pair.short)}
      </span>
    </span>
  );
}
export function PumpScore({ hit }) {
  const score = pumpScore(hit?.ratios);
  if (!score) return null;
  const direction = score.side === "long" ? "BUY" : "SELL";
  const title = [
    hit.s +
      " · " +
      direction +
      " " +
      score.count +
      "/3 · " +
      day(hit.t) +
      " " +
      clock(hit.t) +
      " VN",
    "Long / Short",
    ...["Toàn thị trường", "Top · Tài khoản", "Top · Vị thế"].map(
      (label, i) => {
        const p = hit.ratios[i];
        return label + "   " + (p ? pct(p.long) + " / " + pct(p.short) : "—");
      },
    ),
  ].join("\n");
  return (
    <span
      className={"pump-score " + score.side}
      title={title}
      aria-label={title}
    >
      {score.count}/3
    </span>
  );
}
