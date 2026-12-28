import React, { useEffect, useRef, useState } from "react";
import { chartSteps } from "./chart-values.js";
import { mountChart, stamp } from "./candle-view.js";
import { signed, volume } from "./format.js";
import "./price-chart.css";

function Plot({ armed, hit, frame, live, report, button, onMode }) {
  const plot = useRef(),
    engine = useRef();
  const [message, setMessage] = useState("Đang tải nến…"),
    [partial, setPartial] = useState(false),
    [count, total] = useState(0),
    [retry, bump] = useState(0),
    [status, note] = useState({});
  useEffect(() => {
    setMessage("Đang tải nến…");
    note({});
    onMode(false);
    const view = mountChart({
      plot: plot.current,
      button: button.current,
      hit,
      frame,
      live,
      message: setMessage,
      onMode,
      progress: (text, error) => note({ text, error }),
      onBars: (bars, part) => {
        total(bars.length);
        if (part != null) setPartial(part);
        if (frame === "15m" && hit.kind !== "price") {
          const b = live
            ? bars.find((b) => b.time === hit.t / 1000 - 900)
            : bars.at(-1);
          if (!b) return;
          report({
            change: (100 * (b.close - b.open)) / b.open,
            vol: b.volume,
          });
        }
      },
    });
    engine.current = view;
    return () => view.dispose();
  }, [frame, live, hit, retry, report, button, onMode]);
  return (
    <>
      <div className="price-canvas">
        <div className="price-legend">
          <strong>
            {hit.s} · {frame}
          </strong>
          <span />
        </div>
        <div
          className="price-plot"
          ref={plot}
          tabIndex={0}
          aria-label="Biểu đồ nến. Nhấn để bật thu phóng, Shift và kéo để đo."
        >
          <div className="price-host" />
          <div className="price-marker" hidden>
            <b>
              {hit.kind === "price"
                ? "Cảnh báo " + hit.frame
                : hit.kind === "ob"
                  ? "Order Book Basis 15m"
                  : "Basis 15m"}
            </b>
            <span>{stamp(hit.t / 1000)}</span>
          </div>
          <div className="ruler-region" hidden />
          <div className="ruler-card" hidden>
            <output />
            <button type="button" aria-label="Xóa phép đo">
              ×
            </button>
          </div>
          {armed && (
            <div className="ruler-help">
              Kéo trên biểu đồ hoặc chạm hai điểm để đo · Esc để hủy
            </div>
          )}
          {message && (
            <div className="price-status">
              {message}{" "}
              {message !== "Đang tải nến…" && (
                <button onClick={() => bump((x) => x + 1)}>Thử lại</button>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="price-credit">
        <span>
          Binance Futures · Giờ VN · {count} nến{" "}
          {partial ? "· Nến cuối tính đến lúc cảnh báo" : ""}
        </span>
        {status.text && (
          <span>
            {status.text}{" "}
            {status.error && (
              <button onClick={() => engine.current.retry()}>Thử lại</button>
            )}
          </span>
        )}
        <a href="https://www.tradingview.com/" target="_blank" rel="noreferrer">
          Lightweight Charts™ © 2026 TradingView, Inc.
        </a>
      </div>
    </>
  );
}
export function PriceChart({ hit }) {
  const ob = hit.kind === "ob";
  const [live, mode] = useState(ob),
    [frame, select] = useState("15m"),
    [armed, onMode] = useState(false),
    [signal, report] = useState(null);
  const button = useRef();
  const source = hit.kind === "price" ? hit.frame : "15m";
  const metrics = hit.kind === "price" ? hit : signal;
  return (
    <>
      <div className="row basis-tools price-tools">
        <div>
          {(ob
            ? ["Hiện tại", "Lúc cảnh báo"]
            : ["Lúc cảnh báo", "Hiện tại"]
          ).map((v) => (
            <button
              key={v}
              aria-pressed={live === (v === "Hiện tại")}
              onClick={() => mode(v === "Hiện tại")}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="basis-metrics">
          <div>
            Giá {source}
            <b
              className={
                metrics?.change > 0 ? "green" : metrics?.change < 0 ? "red" : ""
              }
            >
              {signed(metrics?.change)}
            </b>
          </div>
          <div>
            Vol {source}
            <b>
              {metrics?.vol == null ? "—" : "$" + volume.format(metrics.vol)}
            </b>
          </div>
        </div>
        <button
          ref={button}
          type="button"
          className="measure-tool"
          aria-label="Đo biến động giá"
          title="Đo biến động giá (Shift + kéo)"
          aria-pressed={armed}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          >
            <path d="M2 16 16 2l6 6L8 22zM6 12l3 3m0-6 2 2m1-5 3 3m0-6 2 2" />
          </svg>
        </button>
        <div className="price-frames">
          {Object.keys(chartSteps).map((f) => (
            <button
              key={f}
              aria-pressed={frame === f}
              onClick={() => select(f)}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <Plot
        armed={armed}
        key={frame + live}
        hit={hit}
        frame={frame}
        live={live}
        report={report}
        button={button}
        onMode={onMode}
      />
    </>
  );
}
