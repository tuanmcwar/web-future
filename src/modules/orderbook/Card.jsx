import { groupOf } from "./layout.js";
import { Tags } from "./Tags.jsx";
import Copy from "../../client/components/copy.jsx";
import React, { useContext } from "react";
import { Context } from "./context.js";
import { isReversal } from "./reversal.js";
import { fmt, price, percent, time } from "./format.js";

function Left({ expires }) {
  const { now } = useContext(Context);
  const m = Math.ceil(Math.max(0, expires - now) / 60000);
  return (
    <span>
      ◷ Còn {Math.floor(m / 60)}h{String(m % 60).padStart(2, "0")}m
    </span>
  );
}
function Warning({ d, range = 5 }) {
  if (d.buy.range >= range && d.sell.range >= range) return null;
  return (
    <span className="warn">
      ⚠ Thiếu độ sâu ±{range}% · BUY −
      {price(Math.floor(d.buy.range * 10000) / 10000)}% / SELL +
      {price(Math.floor(d.sell.range * 10000) / 10000)}%
    </span>
  );
}
function HistoryValues({ latest }) {
  return (
    <div className="card-history" title={latest ? time(latest.t) : undefined}>
      <span>Lịch sử mới nhất</span>
      <span>Lúc lưu</span>
      <span>TB 15 phút</span>
      <div>Imbalance</div>
      {[latest?.imb, latest?.average].map((value, i) => (
        <strong
          key={i}
          className={value > 0 ? "green" : value < 0 ? "red" : ""}
        >
          {percent(value)}
        </strong>
      ))}
    </div>
  );
}

function DepthRatio({ pct }) {
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) return null;
  // Round once so the displayed shares always sum to 100.00%.
  const hundredths = Math.round(pct * 100);
  const buy = (hundredths / 100).toFixed(2) + "%";
  const sell = ((10000 - hundredths) / 100).toFixed(2) + "%";
  return (
    <div
      className="depth-ratio"
      role="img"
      aria-label={`Tỷ lệ lệnh chờ ±5%: mua ${buy}, bán ${sell}`}
    >
      <div style={{ width: pct + "%" }}>
        <span>{buy}</span>
      </div>
      <div>
        <span>{sell}</span>
      </div>
    </div>
  );
}

function Summary({ d }) {
  return (
    <>
      <div className="mid">
        Giá giữa bid/ask <strong>{price(d.mid)}</strong> · ±5%
      </div>
      <div className="row green">
        <b>●　BUY</b>
        <strong>{fmt(d.buy.total)} USDT</strong>
      </div>
      <div className="row red">
        <b>●　SELL</b>
        <strong>{fmt(d.sell.total)} USDT</strong>
      </div>
      <div className="row">
        Imbalance{" "}
        <strong className={d.imb > 0 ? "green" : d.imb < 0 ? "red" : ""}>
          {percent(d.imb)}
        </strong>
      </div>
      <Warning d={d} />
      <DepthRatio pct={d.pct} />
    </>
  );
}
// Each dash ends at the same head. Normalized lengths follow the rounded
// perimeter even when warnings or multiple tags change the card height.
const runningLight = (
  <svg className="depth-led" aria-hidden="true" focusable="false" fill="none">
    <g stroke="#ff163b" strokeWidth="3">
      {[15, 9, 6].map((width, i) => (
        <rect
          key={width}
          width="100%"
          height="100%"
          rx="14"
          pathLength="100"
          strokeWidth={width}
          strokeOpacity={[0.055, 0.1, 0.18][i]}
          strokeDasharray={`0 ${16 + i * 3} ${14 - i * 3} 70`}
        />
      ))}
      {Array.from({ length: 24 }, (_, i) => (
        <rect
          key={`tail-${i}`}
          width="100%"
          height="100%"
          rx="14"
          pathLength="100"
          strokeOpacity={0.035 + i * 0.009}
          strokeDasharray={`0 ${i * 1.25} ${30 - i * 1.25} 70`}
        />
      ))}
      <rect
        width="100%"
        height="100%"
        rx="14"
        pathLength="100"
        stroke="#ff9296"
        strokeWidth="1.5"
        strokeDasharray="0 28 2 70"
      />
    </g>
  </svg>
);

function Card({ id, data }) {
  const { ticks, selected, online } = useContext(Context);
  const d = ticks[id]?.data;
  const status = online ? ticks[id]?.status || "Đang kết nối" : "Mất kết nối";
  const alarm =
    online && status === "Live" && isReversal(d?.imb, data.latest?.imb);
  return (
    <article
      className={[selected === id && "picked", alarm && "depth-alarm"]
        .filter(Boolean)
        .join(" ")}
    >
      {alarm && runningLight}
      {!selected &&
        ["BASIS", "PUMP"].map((group) =>
          data.tags?.some((tag) => groupOf(tag) === group) ? (
            <span
              key={group}
              className={"wire-dot wire-" + group}
              aria-hidden="true"
            />
          ) : null,
        )}
      <div className="row">
        <h3>
          <i>▥</i>
          {id}
          <Copy s={id} />
        </h3>
        <span
          className={
            online && status === "Live" ? "green small" : "amber small"
          }
        >
          ● {status}
        </span>
      </div>
      {online && d ? (
        <Summary d={d} />
      ) : (
        <p className="empty">Chờ đồng bộ với Binance…</p>
      )}
      <HistoryValues latest={data.latest} />
      <Tags s={id} data={data} />
    </article>
  );
}
const types = { coin: Card };

export { Warning, Left, types };
