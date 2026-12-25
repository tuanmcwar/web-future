import Copy from "../../client/components/copy.jsx";
import React, { useState, useEffect } from "react";
import { hit } from "./filter.js";
import { vn, signs, fmt, titles } from "./criteria.js";
import { Past } from "./Past.jsx";

function Results({ data, nodes, addCoin, busy, online }) {
  const [sort, order] = useState({ col: -1, dir: 1 }),
    [page, move] = useState(0),
    [symbol, show] = useState(null);
  const { filter: f } = data;
  useEffect(() => {
    const esc = (e) => {
      if (e.key === "Escape") show(null);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const { col, dir } = sort;
  const rows = [...data.rows].sort((a, b) => {
    if (col === -1) return dir * a.s.localeCompare(b.s);
    const side = f.rules[col].side,
      x = a.values[col]?.[side],
      y = b.values[col]?.[side];
    return x == null ? Number(y != null) : y == null ? -1 : dir * (x - y);
  });
  const pages = Math.max(1, Math.ceil(rows.length / 20));
  function heading(c, title) {
    return (
      <th key={c}>
        <button
          onClick={() => {
            move(0);
            order({ col: c, dir: col === c ? -dir : c === -1 ? 1 : -1 });
          }}
        >
          {title} {col === c ? (dir > 0 ? "↑" : "↓") : "↕"}
        </button>
      </th>
    );
  }
  return (
    <div className="found">
      <div className="row">
        <h3>Kết quả đã lưu · {rows.length} coin</h3>
        <span>
          {vn(f.target)} VN · {f.frame}
        </span>
      </div>
      <p className="hint">
        {f.rules
          .map((r, i) =>
            r.enabled
              ? titles[i] +
                " " +
                r.side.toUpperCase() +
                " " +
                signs[r.op] +
                " " +
                r.value +
                "%"
              : null,
          )
          .filter(Boolean)
          .join("  " + f.mode + "  ")}
      </p>
      <div className="counts">
        <span>
          Đã quét <b>{data.total}</b>
        </span>
        <span className="green">
          Đạt <b>{rows.length}</b>
        </span>
        <span>
          Không đạt <b>{data.rejected}</b>
        </span>
        <span className="amber">
          Thiếu dữ liệu <b>{data.unknown.length}</b>
        </span>
      </div>
      {data.unknown.length > 0 && (
        <details>
          <summary>Xem mã thiếu dữ liệu</summary>
          {data.unknown.map((s) => (
            <span
              key={s}
              style={{
                display: "inline-flex",
                alignItems: "center",
                marginRight: 10,
              }}
            >
              {s}
              <Copy s={s} />
            </span>
          ))}
        </details>
      )}
      {data.errors.length > 0 && (
        <details>
          <summary>Lỗi API trên {data.errors.length} mã</summary>
          {data.errors.map((s) => (
            <span
              key={s}
              style={{
                display: "inline-flex",
                alignItems: "center",
                marginRight: 10,
              }}
            >
              {s}
              <Copy s={s} />
            </span>
          ))}
        </details>
      )}
      {rows.length ? (
        <>
          <div className="table">
            <table>
              <thead>
                <tr>
                  {heading(-1, "Coin")}
                  {titles.map((title, i) => heading(i, title))}
                  <th>Thêm</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(page * 20, page * 20 + 20).map(({ s, values }) => {
                  const added = nodes.some((n) => n.id === s);
                  return (
                    <tr key={s}>
                      <td>
                        <button className="symbol" onClick={() => show(s)}>
                          {s}
                        </button>
                        <Copy s={s} />
                      </td>
                      {values.map((pair, i) => (
                        <td key={i}>
                          {pair
                            ? ["long", "short"].map((side, j) => (
                                <React.Fragment key={side}>
                                  {j ? " / " : ""}
                                  <span
                                    style={{
                                      fontWeight: pair[side] > 60 ? 800 : 400,
                                    }}
                                    className={
                                      (j ? "red" : "green") +
                                      (hit(f.rules[i], pair) &&
                                      f.rules[i].side === side
                                        ? " match"
                                        : "")
                                    }
                                  >
                                    {fmt(pair[side])}
                                  </span>
                                </React.Fragment>
                              ))
                            : "—"}
                        </td>
                      ))}
                      <td>
                        <button
                          disabled={!online || added || busy}
                          aria-label={(added ? "Đã theo dõi " : "Thêm ") + s}
                          className={added ? "added" : ""}
                          onClick={() => addCoin(s)}
                        >
                          {added ? "✓" : "＋"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="row pager">
            <span>
              <b className="green">Long</b> / <b className="red">Short</b> · Bấm
              mã coin để xem lịch sử
            </span>
            <div>
              <button disabled={!page} onClick={() => move(page - 1)}>
                ‹ Trước
              </button>
              　{page + 1}/{pages}　
              <button
                disabled={page + 1 >= pages}
                onClick={() => move(page + 1)}
              >
                Sau ›
              </button>
            </div>
          </div>
        </>
      ) : (
        <p className="empty">Không có coin đạt điều kiện.</p>
      )}
      {symbol && <Past s={symbol} frame={f.frame} close={() => show(null)} />}
    </div>
  );
}

export { Results };
