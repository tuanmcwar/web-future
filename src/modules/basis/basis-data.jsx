import { Pagination } from "../../client/components/Pagination.jsx";
import { Tabs } from "../../client/components/Tabs.jsx";
import React, { useState, useEffect, useRef } from "react";
import { Ratio } from "../analytics/Ratio.jsx";
import { label } from "../../shared/frames.js";

const time = (t) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(t)
    .replace(",", "");
export function Jumps({ page, signalPage, go, busy }) {
  return (
    <div className="signal-pager">
      {" "}
      <div>
        <button
          disabled={busy || !signalPage || signalPage === page}
          onClick={() => go(signalPage, true)}
        >
          Đến tín hiệu
        </button>
        <button disabled={busy || page === 1} onClick={() => go(1)}>
          Về mới nhất
        </button>
      </div>
    </div>
  );
}
function RatioHistory({ hit, frame }) {
  const [data, set] = useState(),
    [error, fail] = useState(""),
    [retry, refresh] = useState(0),
    [position, move] = useState(1);
  const q = new URLSearchParams({
    s: hit.s,
    t: hit.t,
    kind: hit.kind,
    source: hit.frame || "",
    frame,
  }).toString();
  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function load() {
      try {
        const res = await fetch("/basis-ratios?" + q, {
          signal: controller.signal,
        });
        const value = await res.json();
        if (!res.ok) throw Error(value.error || "Không tải được Long/Short");
        if (!controller.signal.aborted) {
          set(value);
          fail("");
        }
      } catch (e) {
        if (!controller.signal.aborted) fail(e.message);
      }
      if (!controller.signal.aborted) timer = setTimeout(load, 30000);
    }
    load();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, retry]);
  const index = data?.rows.findIndex((x) => x.t === data.signalTime) ?? -1;
  const target = index < 0 ? null : 1 + Math.floor(index / 10);
  const pages = Math.ceil((data?.rows.length || 0) / 10);
  const page = position === "signal" ? target || 1 : Math.min(pages, position);
  const wrap = useRef();
  const scroll = useRef(false);
  useEffect(() => {
    if (!scroll.current || !data) return;
    scroll.current = false;
    const parent = wrap.current.closest("main");
    if (position === "signal")
      wrap.current
        .querySelector(".signal-match")
        ?.scrollIntoView({ block: "center" });
    else parent.scrollTop = 0;
  }, [position, page, data]);
  return (
    <div ref={wrap} className="analysis basis-ratios">
      {error && (
        <div className="warn">
          {data ? "Đang hiển thị dữ liệu cũ. " : ""}
          {error} <button onClick={() => refresh((v) => v + 1)}>Thử lại</button>
        </div>
      )}
      {!data && !error && (
        <p className="empty">Đang tải Long/Short đến mốc tín hiệu…</p>
      )}
      {data && (
        <>
          <div className="signal-note">
            <Jumps
              page={page}
              pages={pages}
              signalPage={target}
              go={(n, jump) => {
                scroll.current = true;
                move(jump ? "signal" : n);
              }}
            />
            {target
              ? (data.signalTime === hit.t
                  ? "Trùng mốc tín hiệu"
                  : "Mốc gần nhất trước tín hiệu") +
                " · " +
                time(data.signalTime) +
                " VN · Trang " +
                target
              : "Chưa có dữ liệu tại hoặc trước tín hiệu."}
          </div>
          <Ratio data={data} signalTime={data.signalTime} page={page - 1} />
          <Pagination
            page={page}
            pages={pages}
            go={(n) => {
              scroll.current = true;
              move(n);
            }}
          />
        </>
      )}
    </div>
  );
}
export default function BasisData({ hit, coin, HistoryPanel, actions }) {
  const items =
    hit.kind === "price"
      ? ["Long/Short", "Lịch sử"]
      : ["Lịch sử", "Long/Short"];
  const [tab, choose] = useState(0),
    [frame, select] = useState("15m");
  const history = items[tab] === "Lịch sử";
  return (
    <div className="basis-data">
      <div className="data-bar">
        <Tabs
          label="Dữ liệu"
          items={items}
          value={tab}
          change={choose}
          width={112}
        />
        {!history && (
          <div className="data-choice">
            {["5m", "15m", "30m", "1h", "4h"].map((f) => (
              <button
                key={f}
                aria-pressed={frame === f}
                onClick={() => select(f)}
              >
                {label(f)}
              </button>
            ))}
          </div>
        )}
      </div>
      {history ? (
        <HistoryPanel hit={hit} coin={coin} {...actions} />
      ) : (
        <RatioHistory key={frame} hit={hit} frame={frame} />
      )}
    </div>
  );
}
