import React from "react";
import { fmt, price, percent } from "./format.js";
import { Warning } from "./Card.jsx";

function Walls({ d, s, range, top }) {
  if (!d) return <p className="empty">Chờ dữ liệu từ Binance…</p>;
  const max = Math.max(...d.sell.walls.concat(d.buy.walls).map((w) => w.v));
  const rows = (side, color) =>
    side.walls
      .slice(0, top)
      .sort((a, b) => b.p - a.p)
      .map((w) => (
        <tr
          key={w.p}
          className={color}
          style={{
            background:
              "linear-gradient(to left, var(--tint) " +
              (w.v / max) * 100 +
              "%, transparent 0)",
          }}
        >
          <td>{price(w.p)}</td>
          <td>{percent(w.d)}</td>
          <td>{price(w.q)}</td>
          <td>{fmt(w.v)}</td>
        </tr>
      ));
  return (
    <>
      <Warning d={d} range={range} />
      <div className="table">
        <table>
          <thead>
            <tr>
              <th>Giá</th>
              <th>Cách giá giữa</th>
              <th>Số lượng {s.slice(0, -4)}</th>
              <th>Giá trị USDT</th>
            </tr>
          </thead>
          <tbody>
            {rows(d.sell, "red")}
            <tr className="center">
              <td colSpan="4">
                Giá giữa bid/ask　 <strong>{price(d.mid)}</strong>
              </td>
            </tr>
            {rows(d.buy, "green")}
          </tbody>
        </table>
      </div>
    </>
  );
}

export { Walls };
