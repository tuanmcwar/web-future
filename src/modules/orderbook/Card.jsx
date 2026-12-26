import Copy from "../../client/components/copy.jsx";
import React, { useContext } from "react";
import { Context } from "./context.js";
import { fmt, price, percent } from "./format.js";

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
function Summary({ d, ratio }) {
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
      {ratio && d.pct != null && (
        <>
          <div className="bar">
            <div style={{ width: d.pct + "%" }} />
          </div>
          <div className="row small">
            <b className="green">BUY {fmt(d.pct)}%</b>
            <b className="red">SELL {fmt(100 - d.pct)}%</b>
          </div>
        </>
      )}
      <Warning d={d} />
    </>
  );
}
function Card({ id, data }) {
  const { ticks, selected, online } = useContext(Context);
  const d = ticks[id]?.data;
  const status = online ? ticks[id]?.status || "Đang kết nối" : "Mất kết nối";
  return (
    <article className={selected === id ? "picked" : ""}>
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
        <Summary d={d} ratio />
      ) : (
        <p className="empty">Chờ đồng bộ với Binance…</p>
      )}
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
