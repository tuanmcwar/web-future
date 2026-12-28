import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { Tabs } from "../../client/components/Tabs.jsx";
import { Pagination } from "../../client/components/Pagination.jsx";
import { titles, kinds } from "./notice-options.js";
import { read, clock } from "../basis/display.js";
import { signed, day, volume } from "../alerts/format.js";

const labels = { ...titles, buy: "Order Book BUY", sell: "Order Book SELL" };
const icons = {
  ob: "M4 4h16v16H4zM4 10h16M4 15h16M11 4v16",
  recovery: "M3 5v15h18M6 9l4 5 4-3 2 1 5-7M16 5h5v5",
  pump: "M4 19l8-8 8 8M4 12l8-8 8 8",
  price: "M2 13h5l3-9 4 16 3-7h5",
  buy: "M4 17l6-6 4 3 7-9M14 5h7v7",
  sell: "M4 6l6 6 4-3 7 9M14 18h7v-7",
};
function Icon({ path }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}
function pct(x, pp = false) {
  return (
    <b className={x > 0 ? "green" : x < 0 ? "red" : ""}>
      {pp ? signed(x).replace("%", " pp") : signed(x)}
    </b>
  );
}
function Summary({ item: x }) {
  if (x.kind === "price")
    return (
      <>
        Giá {x.change > 0 ? "tăng" : "giảm"} {pct(x.change)}　·　Volume{" "}
        {volume.format(x.vol)} USDT
      </>
    );
  if (x.kind === "pump" || x.kind === "recovery")
    return (
      <>
        Basis {pct(x.before)} → {pct(x.b)}　·　
        {x.kind === "pump" ? (
          <>Δ Basis {pct(x.delta, true)}</>
        ) : (
          <>Tăng từ đáy {pct(x.rise)}</>
        )}
      </>
    );
  return (
    <>
      Imbalance {pct(x.before)} → {pct(x.imb)}　·　
      {x.snapshot ? "Snapshot" : "Average"}　·　Độ sâu ±{x.depth || 5}%
      {x.limited > 0 ? " · Thiếu phạm vi" : ""}
    </>
  );
}
function Archived({ item, close }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} className="inbox-archive" onClose={close}>
      <button
        className="close"
        aria-label="Đóng"
        onClick={() => ref.current.close()}
      >
        ×
      </button>
      <h3>
        {item.s} · {labels[item.kind]}
      </h3>
      <p>
        {day(item.t)} · {clock(item.t)} VN
      </p>
      <Summary item={item} />
      <p className="green">BUY　{volume.format(item.buy)} USDT</p>
      <p className="red">SELL　{volume.format(item.sell)} USDT</p>
      Lịch sử tại mốc này không còn. Đây là số liệu đã lưu khi gửi thông báo.
    </dialog>
  );
}
function NoticeRow({ item: x, act, busy }) {
  const toggle = x.seen ? "Đánh dấu chưa đọc" : "Đánh dấu đã đọc";
  return (
    <div className={"inbox-row " + x.kind + (x.seen ? "" : " fresh")}>
      <button
        className="inbox-open"
        disabled={busy}
        onClick={() => act(x, true, true)}
      >
        <span className="inbox-icon">
          <Icon path={icons[x.kind]} />
        </span>
        <span className="inbox-copy">
          <span className="inbox-meta">
            <strong>{x.s}</strong>
            <b>{labels[x.kind]}</b>
            <small>{x.frame.toUpperCase()}</small>
          </span>
          <span className="inbox-stats">
            <Summary item={x} />
          </span>
        </span>
        <time title={day(x.t) + " · " + clock(x.t) + " VN"}>{clock(x.t)}</time>
        <Icon path="M9 6l6 6-6 6" />
      </button>
      <button
        className="inbox-dot"
        title={toggle}
        aria-label={toggle + " · " + x.s}
        disabled={busy}
        onClick={() => act(x, !x.seen, false)}
      />
    </div>
  );
}
export function Inbox({ active, unread, setUnread, open }) {
  const [filter, setFilter] = useState({
    page: 1,
    kind: "",
    query: "",
    unread: 0,
  });
  const [query, search] = useState(""),
    [data, setData] = useState(null),
    [busy, setBusy] = useState(false),
    [err, error] = useState(""),
    [archived, archive] = useState(null),
    [revision, refresh] = useState(0);
  const main = useRef(),
    scroll = useRef(0),
    epoch = useRef(0);
  function change(fields) {
    scroll.current = 0;
    if (main.current) main.current.scrollTop = 0;
    setFilter((old) => ({ ...old, page: 1, ...fields }));
  }
  useEffect(() => {
    const timer = setTimeout(() => {
      if (query !== filter.query) change({ query });
    }, 220);
    return () => clearTimeout(timer);
  }, [query, filter.query]);
  useLayoutEffect(() => {
    if (active) main.current.scrollTop = scroll.current;
    return () => {
      epoch.current++;
    };
  }, [active]);
  useEffect(() => {
    let timer,
      seq = 0;
    async function load() {
      const ticket = ++seq;
      try {
        const result = await read(
          "/inbox?" + new URLSearchParams(active ? filter : { count: 1 }),
        );
        if (ticket !== seq) return;
        setUnread(result.unread);
        if (active) {
          setData(result);
          if (result.page !== filter.page)
            setFilter({ ...filter, page: result.page });
          error("");
        }
      } catch (e) {
        if (active && ticket === seq) error(e.message);
      }
    }
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(load, 150);
    }
    function visible() {
      if (!document.hidden) schedule();
    }
    load();
    window.addEventListener("inbox-change", schedule);
    document.addEventListener("visibilitychange", visible);
    return () => {
      seq++;
      clearTimeout(timer);
      window.removeEventListener("inbox-change", schedule);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [active, filter, revision, setUnread]);
  async function act(item, seen, navigate) {
    if (busy) return;
    const ticket = epoch.current;
    setBusy(true);
    error("");
    if (navigate) scroll.current = main.current.scrollTop;
    try {
      const result = await read(
        "/action",
        item
          ? {
              op: "inboxRead",
              item: {
                t: item.t,
                s: item.s,
                kind: item.kind,
                frame: item.frame,
              },
              seen,
            }
          : { op: "inboxReadAll" },
      );
      if (ticket !== epoch.current) return;
      if (navigate && !open({ ...item, hasRecord: result.hasRecord }))
        archive(item);
    } catch (e) {
      error(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (!active) return null;
  const groups = {};
  for (const x of data?.rows || []) (groups[day(x.t)] ??= []).push(x);
  return (
    <div className="report inbox" ref={main}>
      <div className="brand">
        Thông báo <span> /　7 ngày gần nhất</span>
      </div>
      <button
        className="inbox-all"
        disabled={busy || !unread}
        onClick={() => act(null)}
      >
        <Icon path="M2 12l5 5L17 6M12 16l2 2 9-11" />
        Đánh dấu tất cả đã đọc
      </button>
      <div className="report-body">
        <div className="inbox-bar">
          <Tabs
            label="Trạng thái thông báo"
            items={[
              "Tất cả (" + (data?.total ?? 0) + ")",
              "Chưa đọc (" + (data?.pending ?? 0) + ")",
            ]}
            value={filter.unread}
            change={(unread) => change({ unread })}
            width={144}
          />
          <label>
            <Icon path="M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0" />
            <input
              type="search"
              aria-label="Tìm coin"
              placeholder="Tìm coin…"
              value={query}
              maxLength={32}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <select
            aria-label="Loại thông báo"
            value={filter.kind}
            onChange={(e) => change({ kind: e.target.value })}
          >
            <option value="">Tất cả loại</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {labels[k]}
              </option>
            ))}
          </select>
        </div>
        {err && (
          <p role="alert" className="red">
            {err} <button onClick={() => refresh((v) => v + 1)}>Thử lại</button>
          </p>
        )}
        {!err && !data?.rows.length && (
          <div className="inbox-empty">
            {!data
              ? "Đang tải…"
              : filter.query || filter.kind
                ? "Không có thông báo phù hợp."
                : filter.unread
                  ? "Bạn đã đọc hết thông báo."
                  : "Chưa có thông báo trong 7 ngày qua. Bạn có thể chọn loại tin trong Cài đặt → Thông báo → Web."}
          </div>
        )}
        {Object.entries(groups).map(([d, items]) => (
          <section key={d}>
            <h3>
              {d === day(data.now)
                ? "Hôm nay · "
                : d === day(data.now - 86400000)
                  ? "Hôm qua · "
                  : ""}
              {d} <small>{items.length}</small>
            </h3>
            <div className="inbox-list">
              {items.map((x) => (
                <NoticeRow
                  key={[x.t, x.kind, x.frame, x.s].join(":")}
                  item={x}
                  act={act}
                  busy={busy}
                />
              ))}
            </div>
          </section>
        ))}
        {data?.pages > 1 && (
          <Pagination
            page={data.page}
            pages={data.pages}
            go={(page) => change({ page })}
          />
        )}
      </div>
      {archived && <Archived item={archived} close={() => archive(null)} />}
    </div>
  );
}
