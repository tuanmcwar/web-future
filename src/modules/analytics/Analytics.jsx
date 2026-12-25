import { preferences } from "../../client/preferences.js";
import React, { useState, useEffect } from "react";
import { clock } from "./format.js";
import { Flow } from "./Flow.jsx";
import { Ratio } from "./Ratio.jsx";

const frames = ["5m", "15m", "30m", "1h", "4h"];
function Panel({ s, kind, interval }) {
  const [data, set] = useState(null),
    [error, fail] = useState(""),
    [page, go] = useState(0),
    [retry, bump] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function update() {
      try {
        const r = await fetch(
          "/analytics?" + new URLSearchParams({ s, kind, interval }),
          { signal: controller.signal },
        );
        const o = await r.json();
        if (!r.ok) throw Error(o.error || "Không có dữ liệu");
        if (!controller.signal.aborted) {
          set(o);
          fail("");
          go((p) => Math.min(p, Math.ceil(o.rows.length / 10) - 1));
        }
      } catch (e) {
        if (!controller.signal.aborted) fail(e.message);
      }
      if (!controller.signal.aborted)
        timer = setTimeout(update, kind === "flow" ? 5000 : 30000);
    }
    update();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [s, kind, interval, retry]);
  const pages = data ? Math.ceil(data.rows.length / 10) : 0;
  return (
    <>
      {error && (
        <div className="warn">
          {data ? "Đang hiển thị dữ liệu cũ. " : ""}
          {error} <button onClick={() => bump(retry + 1)}>Thử lại</button>
        </div>
      )}
      {!data && !error && <p className="empty">Đang lấy dữ liệu Binance…</p>}
      {data && (
        <>
          {kind === "flow" ? (
            <Flow data={data} page={page} />
          ) : (
            <Ratio data={data} page={page} />
          )}
          <div className="row pager">
            <span>Cập nhật {clock.format(data.at)} VN</span>
            <div>
              <button disabled={!page} onClick={() => go(page - 1)}>
                ‹ Trước
              </button>
              　{page + 1}/{pages}　
              <button disabled={page + 1 >= pages} onClick={() => go(page + 1)}>
                Sau ›
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
export default React.memo(function Analytics({ s, kind }) {
  const [frame, select] = useState(() => {
    const v = preferences.getItem("depthFrame");
    return frames.includes(v) ? v : "15m";
  });
  return (
    <div className="analysis">
      <div className="wall-filter">
        <div role="group" aria-label="Khung thời gian">
          {frames.map((f) => (
            <button
              key={f}
              aria-pressed={frame === f}
              onClick={() => {
                preferences.setItem("depthFrame", f);
                select(f);
              }}
            >
              {f.replace("h", "H")}
            </button>
          ))}
        </div>
        <span>{kind === "flow" ? "Mua / bán chủ động" : "Long / Short"}</span>
      </div>
      <Panel key={frame} s={s} interval={frame} kind={kind} />
    </div>
  );
});
