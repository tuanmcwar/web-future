import { Pagination } from "../../client/components/Pagination.jsx";
import { Jumps } from "../basis/basis-data.jsx";
import React, { useEffect, useState, useRef, useContext } from "react";
import { Context } from "./context.js";
import { fmt, price, percent, stamp, time } from "./format.js";
import { Left, Warning } from "./Card.jsx";

function shortTime(t) {
  const { hour, minute } = stamp(t);
  return hour + ":" + minute;
}
function HistoryEntry({ d, highlight, depth = 5 }) {
  if (depth === 10) {
    const imb = (v) =>
      v?.buy > 0 && v.sell > 0
        ? ((v.buy - v.sell) * 100) / Math.min(v.buy, v.sell)
        : null;
    const avg = d.average;
    d = {
      ...d,
      buy: { total: d.ten?.buy },
      sell: { total: d.ten?.sell },
      imb: imb(d.ten),
      average: avg?.ten ? { ...avg, ...avg.ten, imb: imb(avg.ten) } : null,
    };
  }
  const a = d.average;
  const sideColor = (v) => (v > 0 ? "green" : v < 0 ? "red" : "");
  return (
    <section className={highlight ? "compare signal-match" : "compare"}>
      <div className="row">
        <b>◷　{time(d.t)}</b>
        <span>
          {d.onlyAverage
            ? "Chưa có ảnh chụp"
            : "Giá giữa bid/ask　" + price(d.mid)}
        </span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Chỉ số</th>
            <th>Tại thời điểm lưu</th>
            <th>
              Average
              {a && (
                <span>
                  {" "}
                  · {shortTime(a.start)} – {shortTime(a.end)}
                </span>
              )}
            </th>
          </tr>
        </thead>
        <tbody>
          {["buy", "sell"].map((side, i) => (
            <tr key={side} className={i ? "red" : "green"}>
              <td>
                ●　{side.toUpperCase()} <small>USDT</small>
              </td>
              <td>{fmt(d[side]?.total)}</td>
              <td>{fmt(a?.[side])}</td>
            </tr>
          ))}
          <tr>
            <td>Imbalance</td>
            <td className={sideColor(d.imb)}>{percent(d.imb)}</td>
            <td className={sideColor(a?.imb)}>{percent(a?.imb)}</td>
          </tr>
        </tbody>
      </table>
      {!d.onlyAverage &&
        (depth === 5 ? (
          <Warning d={d} />
        ) : d.ten?.limited ? (
          <div className="warn">Thiếu độ sâu ±10%</div>
        ) : null)}
      {a ? (
        <div className="samples">
          <span className={a.count < a.expected ? "amber" : ""}>
            {a.count}/{a.expected} mẫu
            {a.count < a.expected ? " · Chưa đủ 15 phút" : ""}
          </span>
          {a.limited > 0 && (
            <span className="amber">
              {a.limited} mẫu thiếu độ sâu ±{depth}%
            </span>
          )}
        </div>
      ) : (
        <div className="samples">Chưa có dữ liệu trung bình cho kỳ trước.</div>
      )}
    </section>
  );
}
function History({ s, signalTime, ob = false, depth = 5 }) {
  const { rev } = useContext(Context);
  const anchor = useRef(null),
    pending = useRef(ob ? "signal" : null);
  const [loading, load] = useState(false);
  const [page, setPage] = useState(ob ? "signal" : 1),
    [h, setH] = useState(null);
  useEffect(() => {
    let current = true;
    load(true);
    fetch(
      "/history?s=" +
        encodeURIComponent(s) +
        "&page=" +
        page +
        (signalTime ? "&signal=" + signalTime : ""),
    )
      .then((r) => r.json())
      .then((v) => {
        if (current) {
          setH(v);
          load(false);
        }
      })
      .catch(() => {
        if (current) {
          setH({ error: "Lỗi tải lịch sử" });
          load(false);
        }
      });
    return () => (current = false);
  }, [page, s, rev[s], signalTime]);
  useEffect(() => {
    if (!pending.current || !anchor.current) return;
    const main = anchor.current.closest("main");
    if (pending.current === "signal")
      main.querySelector(".signal-match")?.scrollIntoView({ block: "center" });
    else main.scrollTop = 0;
    pending.current = null;
  }, [h]);
  if (!h || h.error) return <p>{h?.error || "Đang tải…"}</p>;
  return (
    <>
      <div ref={anchor} className="history-count">
        ±{depth}% · {h.n} bản ghi
      </div>
      {signalTime && h.n > 0 && (
        <div className="signal-note">
          <Jumps
            busy={loading}
            page={h.page}
            pages={h.pages}
            signalPage={h.signalPage}
            go={(n, jump) => {
              pending.current = jump ? "signal" : "top";
              setPage(jump ? "signal" : n);
            }}
          />
          {h.recordTime
            ? "Cùng kỳ 15 phút với tín hiệu · " +
              time(h.recordTime) +
              " · Trang " +
              h.signalPage
            : "Không có bản ghi Order Book trong kỳ tín hiệu."}
        </div>
      )}
      {!h.n && <p>Đang chờ bản ghi đầu tiên…</p>}
      {h.rows.map((d) => (
        <HistoryEntry
          depth={depth}
          d={d}
          key={d.t}
          highlight={!!signalTime && d.t === h.recordTime}
        />
      ))}
      <Pagination
        busy={loading}
        page={h.page}
        pages={h.pages}
        go={(n) => {
          if (signalTime) pending.current = "top";
          setPage(n);
        }}
      />
    </>
  );
}
function BasisHistory({ hit, coin, addCoin, busy, removeCoin, renewCoin }) {
  if (!coin)
    return (
      <div className="inactive-book">
        <p>
          Coin chưa được theo dõi, đã hết hạn hoặc đã bị xóa. Thêm lại để bắt
          đầu lưu lịch sử mới.
        </p>
        <button
          className="coin-add"
          disabled={busy}
          onClick={() => addCoin(hit.s)}
        >
          ＋ Thêm vào Order Book
        </button>
      </div>
    );
  return (
    <>
      <div className="mid">
        <Left expires={coin.data.expires} /> · Hết hạn {time(coin.data.expires)}
      </div>
      <History
        s={hit.s}
        signalTime={hit.t}
        ob={hit.kind === "ob" || hit.kind === "depth"}
        depth={hit.depth || 5}
      />
      <div className="actions">
        <button disabled={busy} onClick={() => renewCoin(hit.s)}>
          ＋ Gia hạn 12h
        </button>
        <button
          disabled={busy}
          className="red"
          onClick={() => removeCoin(hit.s)}
        >
          Xóa coin
        </button>
      </div>
    </>
  );
}

export { History, BasisHistory };
