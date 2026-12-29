import React, { useEffect, useState } from "react";
import "./chart-tools.css";

function Funding({ symbol, mode }) {
  const [quote, setQuote] = useState(null);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    let timer, ctl;
    async function refresh() {
      clearTimeout(timer);
      ctl?.abort();
      if (document.hidden) return;
      const task = (ctl = new AbortController());
      let delay = 15000;
      try {
        const res = await fetch(
          "/chart-funding?" + new URLSearchParams({ s: symbol, mode }),
          { signal: task.signal, cache: "no-store" },
        );
        if (!res.ok) throw Error();
        const { rate, due, now } = await res.json();
        if (task.signal.aborted) return;
        if (![rate, due, now].every(Number.isFinite)) throw Error();
        const at = Date.now();
        tick(at);
        setQuote({ rate, end: at + due - now });
        delay = Math.min(delay, Math.max(1500, due - now + 300));
      } catch {
        if (task.signal.aborted) return;
        setQuote(null);
      }
      timer = setTimeout(refresh, delay);
    }
    refresh();
    const interval = setInterval(() => tick(Date.now()), 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      clearInterval(interval);
      clearTimeout(timer);
      ctl?.abort();
    };
  }, [symbol, mode]);
  const sec = quote && Math.ceil((quote.end - now) / 1000);
  const rate = sec > 0 ? quote.rate : null;
  const time =
    sec > 0
      ? [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60]
          .map((x) => String(x).padStart(2, "0"))
          .join(":")
      : "--:--:--";
  return (
    <span
      className="chart-funding"
      title="Funding hiện tại · Đếm ngược đến kỳ tiếp theo"
    >
      Funding{" "}
      <b className={rate > 0 ? "green" : rate < 0 ? "red" : ""}>
        {rate == null
          ? "—"
          : (rate > 0 ? "+" : "") + (100 * rate).toFixed(6) + "%"}
      </b>
      / ◷ <b>{time}</b>
    </span>
  );
}
export function ChartTools({
  symbol,
  mode = "REAL",
  button,
  armed,
  toggle,
  disabled,
}) {
  return (
    <>
      <button
        type="button"
        className="measure-tool chart-measure"
        ref={button}
        aria-label="Đo biến động giá"
        title="Đo % · Kéo trên biểu đồ"
        disabled={disabled}
        aria-pressed={armed}
        onClick={toggle}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinejoin="round"
        >
          <path d="M2 16 16 2l6 6L8 22zM6 12l3 3m0-6 2 2m1-5 3 3m0-6 2 2" />
        </svg>
      </button>
      <Funding key={mode + ":" + symbol} symbol={symbol} mode={mode} />
    </>
  );
}
