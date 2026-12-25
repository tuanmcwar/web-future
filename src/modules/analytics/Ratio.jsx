import React from "react";
import { when, n, labels } from "./format.js";
import { Balance } from "./Flow.jsx";

export function Ratio({ data, page, signalTime }) {
  const r = data.rows[0];
  return (
    <>
      <div className="ratio-list">
        {labels.map((label, i) => (
          <div key={i}>
            <b>{label}</b>
            <Balance a={r.values[i]?.long} b={r.values[i]?.short} />
          </div>
        ))}
      </div>
      <p className="meta">
        Mốc mới nhất {when(r.t)} VN · Top Trader là nhóm 20% có số dư ký quỹ cao
        nhất. Dấu — cho biết chưa có số liệu tại mốc đó.
      </p>
      {data.partial && (
        <div className="warn">
          Một số nguồn Binance chưa phản hồi. Đang chờ lần cập nhật tiếp theo.
        </div>
      )}
      <div className="table">
        <table>
          <thead>
            <tr>
              <th>Giờ VN</th>
              <th>Toàn thị trường</th>
              <th>Top · Tài khoản</th>
              <th>Top · Vị thế</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.slice(page * 10, page * 10 + 10).map((x) => (
              <tr
                key={x.t}
                className={x.t === signalTime ? "signal-match" : undefined}
                aria-current={x.t === signalTime ? "true" : undefined}
              >
                <td>{when(x.t)}</td>
                {x.values.map((v, i) => (
                  <td key={i}>
                    {v ? (
                      <>
                        <span
                          style={{ fontWeight: v.long > 60 ? 800 : 400 }}
                          className="green"
                        >
                          {n(v.long)}%
                        </span>{" "}
                        /{" "}
                        <span
                          style={{ fontWeight: v.short > 60 ? 800 : 400 }}
                          className="red"
                        >
                          {n(v.short)}%
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
