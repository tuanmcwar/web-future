import React from "react";
import { when, n, value, tone, signed } from "./format.js";

function Balance({ a, b, buy = false }) {
  if (a == null) return <div className="mid">Chưa có dữ liệu</div>;
  return (
    <>
      <div className="bar">
        <div style={{ width: a + "%" }} />
      </div>
      <div className="row small">
        <b className="green">
          {buy ? "BUY" : "Long"} {n(a)}%
        </b>
        <b className="red">
          {buy ? "SELL" : "Short"} {n(b)}%
        </b>
      </div>
    </>
  );
}
function Flow({ data, page }) {
  const r = data.rows[0];
  return (
    <>
      <div className="insights">
        <div>
          <div className="row">
            <b>
              {r.live ? "Đang hình thành" : "Đã đóng"} · {when(r.t)}
            </b>
            <span>{value(r.price)}</span>
          </div>
          {r.volume ? (
            <Balance
              buy
              a={(100 * r.buy) / r.volume}
              b={(100 * r.sell) / r.volume}
            />
          ) : (
            <div>Chưa có giao dịch</div>
          )}
        </div>
        <div className="metrics">
          {[
            ["Volume", r.volume],
            ["Delta", r.delta],
            ["Delta/Vol", r.pct],
            ["CVD", r.cvd],
          ].map(([label, x], i) => (
            <div key={label}>
              <span>{label}</span>
              <strong className={i ? tone(x) : ""}>
                {i ? signed(x) : n(x)}
                {i === 2 && x != null ? "%" : ""}
              </strong>
            </div>
          ))}
        </div>
      </div>
      <p className="meta">
        USDT · Giờ mở nến (VN) · CVD tính từ 0 lúc {when(data.start)} VN, tối đa
        100 nến đã đóng và nến đang chạy.
      </p>
      <div className="table">
        <table>
          <thead>
            <tr>
              {[
                "Mở nến",
                "Giá",
                "Taker Buy",
                "Taker Sell",
                "Delta",
                "Delta/Vol",
                "CVD",
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.slice(page * 10, page * 10 + 10).map((x) => (
              <tr key={x.t}>
                <td>
                  {x.live && (
                    <span className="amber" title="Nến chưa đóng">
                      ●{" "}
                    </span>
                  )}
                  {when(x.t)}
                </td>
                <td>{value(x.price)}</td>
                <td className="green">{n(x.buy)}</td>
                <td className="red">{n(x.sell)}</td>
                <td className={tone(x.delta)}>{signed(x.delta)}</td>
                <td className={tone(x.pct)}>
                  {x.pct == null ? "—" : signed(x.pct) + "%"}
                </td>
                <td className={tone(x.cvd)}>{signed(x.cvd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export { Balance, Flow };
