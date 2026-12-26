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
    <div className="warn">
      ⚠ Thiếu độ sâu ±{range}% · BUY −
      {price(Math.floor(d.buy.range * 10000) / 10000)}% / SELL +
      {price(Math.floor(d.sell.range * 10000) / 10000)}%
    </div>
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
      <div style={{ width: pct + "%" }}><span>{buy}</span></div>
      <div><span>{sell}</span></div>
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
      <footer className="source-tags">
        {data.tags?.map((tag) => (
          <span
            key={tag}
            className={
              tag === "BASIS"
                ? "source-basis"
                : tag === "MANUAL"
                  ? "source-manual"
                  : "source-pump"
            }
          >
            {tag}
          </span>
        ))}
      </footer>
    </article>
  );
}
const types = { coin: Card };

export { Warning, Left, types };
