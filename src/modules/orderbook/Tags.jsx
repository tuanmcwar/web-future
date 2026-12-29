import { PumpScore } from "../alerts/PumpScore.jsx";
import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useContext,
} from "react";
import { createPortal } from "react-dom";
import { Context } from "./context.js";
import { stamp, percent } from "./format.js";
import { price, money } from "../trade/model.js";
import "./tags.css";

export function useTradeTags(active) {
  const [state, set] = useState(null);
  useEffect(() => {
    if (!active) {
      set(null);
      return;
    }
    let done = false,
      timer;
    const ctrl = new AbortController();
    async function poll() {
      let delay = 5000;
      try {
        if (document.hidden) return;
        const r = await fetch("/action", {
          method: "POST",
          headers: { "X-Dashboard": "1", "Content-Type": "application/json" },
          body: JSON.stringify({ op: "trading", action: "tags" }),
          signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(15000)]),
        });
        if (r.status === 401 || r.status === 403) {
          set(null);
          delay = 30000;
          return;
        }
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!data.mode) delay = 20000;
        if (!done) set(data);
      } catch {
        delay = 12000;
        if (!done) set((old) => (old ? { ...old, stale: true } : null));
      } finally {
        if (!done) timer = setTimeout(poll, delay);
      }
    }
    poll();
    return () => {
      done = true;
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [active]);
  return state;
}
const color = (n) => (n > 0 ? "green" : n < 0 ? "red" : "");
function Line({ label, value, tone = "" }) {
  return (
    <div>
      <span>{label}</span>
      <b className={tone}>{value}</b>
    </div>
  );
}
function OrderInfo({ hit }) {
  const { day, month, hour, minute } = stamp(hit.t);
  const pair = [hit.before, hit.imb],
    snap = hit.snapshots ?? (hit.snapshot ? pair : []),
    avg = hit.averages ?? (!hit.snapshot ? pair : []);
  return (
    <>
      <Line
        label="Thời gian"
        value={day + "/" + month + " · " + hour + ":" + minute + " VN"}
      />
      <Line label="Độ sâu" value={"±" + hit.depth + "%"} />
      {[
        "Imbalance trước",
        "Imbalance sau",
        "Imbalance Average trước",
        "Imbalance Average sau",
      ].map((label, i) => {
        const value = (i < 2 ? snap : avg)[i % 2];
        return (
          <Line
            key={label}
            label={label}
            value={percent(value)}
            tone={color(value)}
          />
        );
      })}
      <Line label="Cảnh báo" value="⏸ Đang tạm dừng" />
    </>
  );
}
function TradeInfo({ rows, trades }) {
  const [mark, setMark] = useState(null);
  const symbol = rows.find((r) => !r.status)?.symbol;
  useEffect(() => {
    if (!symbol || trades.stale) return;
    const ctrl = new AbortController();
    let timer;
    async function update() {
      try {
        if (document.hidden) {
          timer = setTimeout(update, 3000);
          return;
        }
        const r = await fetch("/action", {
          method: "POST",
          headers: { "X-Dashboard": "1", "Content-Type": "application/json" },
          body: JSON.stringify({
            op: "trading",
            action: "tagMark",
            symbol,
            revision: trades.revision,
          }),
          signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(5000)]),
        });
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!ctrl.signal.aborted) setMark(data.mark);
      } catch {
        setMark(null);
        return;
      }
      if (!ctrl.signal.aborted) timer = setTimeout(update, 3000);
    }
    update();
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [symbol, trades.revision, trades.stale]);
  if (mark && !trades.stale)
    rows = rows.map((p) => ({
      ...p,
      pnl: (mark - p.entry) * p.qty * (p.side === "LONG" ? 1 : -1),
    }));

  return (
    <>
      <Line label="Tài khoản" value={trades.mode} />
      {trades.stale && <strong>Chưa đồng bộ · Dữ liệu cũ</strong>}
      {rows.map((p, i) => (
        <React.Fragment key={i}>
          <Line
            label={p.status ? "Limit đang chờ" : "Hướng"}
            value={p.side + " ×" + p.leverage}
            tone={p.side === "LONG" ? "green" : "red"}
          />
          <Line
            label={p.status ? "Giá Limit" : "Entry"}
            value={price(p.entry)}
          />
          <Line label="Ký quỹ" value={money(p.margin) + " USDT"} />
          {p.status ? (
            <Line label="Số lượng còn chờ" value={price(p.qty)} />
          ) : (
            <>
              <Line
                label="PnL"
                value={(p.pnl > 0 ? "+" : "") + money(p.pnl) + " USDT"}
                tone={color(p.pnl)}
              />
              {["tp", "sl"].map((k) => (
                <Line
                  key={k}
                  label={k.toUpperCase()}
                  value={p[k]?.map(price).join(" · ") || "—"}
                  tone={k === "tp" ? "green" : "red"}
                />
              ))}
            </>
          )}
        </React.Fragment>
      ))}
    </>
  );
}
function Tip({ s, tag, anchor, children }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const el = ref.current;
    const place = () => {
      const r = anchor.getBoundingClientRect(),
        w = el.offsetWidth,
        h = el.offsetHeight;
      el.style.left =
        Math.max(
          8,
          Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2),
        ) + "px";
      el.style.top =
        Math.max(
          8,
          Math.min(
            innerHeight - h - 8,
            r.top > h + 16 ? r.top - h - 8 : r.bottom + 8,
          ),
        ) + "px";
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    window.addEventListener("resize", place);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [anchor]);
  return createPortal(
    <div
      role="tooltip"
      ref={ref}
      className={"coin-tip " + (tag === "TRADE" ? "trade-tip" : "")}
    >
      <strong>
        {s} · {tag}
      </strong>
      {children}
    </div>,
    document.body,
  );
}
export function Tags({ s, data }) {
  const { jumpTag, trades, page } = useContext(Context);
  const rows = trades?.rows?.filter((p) => p.symbol === s) || [];
  const [tip, setTip] = useState(null),
    timer = useRef();
  function hide() {
    clearTimeout(timer.current);
    setTip(null);
  }
  useEffect(() => {
    hide();
    return () => clearTimeout(timer.current);
  }, [page, data.pausedHit?.t, !!rows.length]);
  const tags = [...(data.tags?.length ? data.tags : ["MANUAL"])].sort(
    (a, b) => Number(b.startsWith("PUMP")) - Number(a.startsWith("PUMP")),
  );
  if (data.pausedHit) tags.push("ORDERBOOK");
  if (rows.length) tags.push("TRADE");
  return (
    <footer className="source-tags">
      {tags.map((tag) => {
        const kind = tag.split(" ")[0].toLowerCase();
        if (kind === "manual")
          return (
            <span key={tag} className="source-manual">
              {tag}
            </span>
          );
        function hover(e) {
          if (!["trade", "orderbook"].includes(kind)) return;
          const anchor = e.currentTarget;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setTip({ tag, anchor }), 250);
        }
        const source = (
          <span
            className={"nodrag nopan source-" + kind}
            key={tag}
            role="button"
            tabIndex={0}
            onMouseEnter={hover}
            onMouseLeave={hide}
            onFocus={hover}
            onBlur={hide}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (["Enter", " "].includes(e.key)) {
                e.preventDefault();
                e.currentTarget.click();
              }
            }}
            onClick={(e) => {
              e.stopPropagation();
              hide();
              jumpTag(s, tag, tag === "ORDERBOOK" ? data.pausedHit : null);
            }}
          >
            {tag}
          </span>
        );
        if (kind !== "pump") return source;
        return (
          <div className="pump-pair" key={tag}>
            {source}
            <PumpScore hit={data.pumps?.[tag]} />
          </div>
        );
      })}
      {tip && tags.includes(tip.tag) && page === "book" && (
        <Tip s={s} {...tip}>
          {tip.tag === "TRADE" ? (
            <TradeInfo key={trades.revision} trades={trades} rows={rows} />
          ) : (
            <OrderInfo hit={data.pausedHit} />
          )}
        </Tip>
      )}
    </footer>
  );
}
