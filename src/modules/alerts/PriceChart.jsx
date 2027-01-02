import { ChartTools } from "../../client/components/ChartTools.jsx";
import { groupSignals, types, initialFilters } from "./markers.js";
import React, { useMemo, useEffect, useRef, useState } from "react";
import { chartSteps } from "./chart-values.js";
import { mountChart } from "./candle-view.js";
import { signed, volume } from "./format.js";
import "./price-chart.css";

function Plot({ groups, armed, hit, frame, live, report, button, onMode }) {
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
  useEffect(() => {
    engine.current.setMarkers(groups);
  }, [groups, retry, hit]);
  return (
    <>
      <div className="price-canvas">
        <div className="price-legend">
          <strong>
            {hit.s} · {frame}
          </strong>
          <span />
          <ChartTools symbol={hit.s} button={button} armed={armed} />
        </div>
        <div
          className="price-plot"
          ref={plot}
          tabIndex={0}
          aria-label="Biểu đồ nến. Nhấn để bật thu phóng, Shift và kéo để đo."
        >
          <div className="price-host" />
          <div className="signal-layer" aria-hidden="true" />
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
  const [live, mode] = useState(!(hit.fromInbox && hit.kind === "price")),
    [frame, select] = useState("15m"),
    [armed, onMode] = useState(false),
    [signal, report] = useState(null);
  const button = useRef();
  const { groups, filters, choose, failed, retry } = useSignals(
    hit,
    live,
    hit.book ? bookFilters(hit, true) : undefined,
  );
  const source = hit.kind === "price" ? hit.frame : "15m";
  const metrics = hit.kind === "price" ? hit : signal;
  return (
    <>
      <div className="row basis-tools price-tools">
        {!!hit.t && (
          <div>
            {["Hiện tại", "Lúc cảnh báo"].map((v) => (
              <button
                key={v}
                aria-pressed={live === (v === "Hiện tại")}
                onClick={() => mode(v === "Hiện tại")}
              >
                {v}
              </button>
            ))}
          </div>
        )}
        {!!hit.t && (
          <div className="basis-metrics">
            <div>
              Giá {source}
              <b
                className={
                  metrics?.change > 0
                    ? "green"
                    : metrics?.change < 0
                      ? "red"
                      : ""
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
        )}
        {live && !hit.plain && (
          <SignalOptions filters={filters} choose={choose} />
        )}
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
      {live && failed && (
        <div className="warn">
          Chưa cập nhật được mốc cảnh báo.{" "}
          <button onClick={() => retry((x) => x + 1)}>Thử lại</button>
        </div>
      )}
      <Plot
        groups={groups}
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

export function bookFilters(hit, candle = false) {
  return {
    recovery: !!(hit.basis || hit.pump),
    price: !!hit.pump,
    ob: !!(hit.orderbook || (candle && hit.basis)),
    pump: false,
  };
}
export function useSignals(hit, live, defaults) {
  const [filters, choose] = useState(
    () => defaults ?? initialFilters(hit.kind),
  );
  const [rows, setRows] = useState(null),
    [failed, fail] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    if (hit.plain || (!live && hit.kind !== "price")) return;
    const query = new URLSearchParams({ s: hit.s });
    if (!live || filters.price) query.set("pump", "1");
    if (!live) query.set("at", String(hit.t));
    let timer, controller;
    async function load() {
      controller?.abort();
      const task = (controller = new AbortController());
      try {
        const response = await fetch("/chart-signals?" + query, {
          signal: task.signal,
        });
        if (!response.ok) throw Error();
        const next = await response.json();
        if (!task.signal.aborted) {
          setRows(next);
          fail(false);
        }
      } catch {
        if (!task.signal.aborted) fail(true);
      } finally {
        if (controller === task) controller = null;
      }
    }
    function refresh() {
      clearTimeout(timer);
      timer = setTimeout(load, 350);
    }
    function visible() {
      if (!document.hidden) refresh();
    }
    function updatePump({ detail }) {
      if (detail.s !== hit.s || (!live && detail.t !== hit.t)) return;
      setRows(
        (old) =>
          old?.map((row) =>
            row.kind === "price" &&
            row.frame === detail.frame &&
            row.t === detail.t
              ? { ...row, ratios: detail.ratios }
              : row,
          ) ?? old,
      );
      if (controller) refresh();
    }
    load();
    window.addEventListener("pump-ratios", updatePump);
    window.addEventListener("alert-change", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", visible);
    return () => {
      controller?.abort();
      clearTimeout(timer);
      window.removeEventListener("pump-ratios", updatePump);
      window.removeEventListener("alert-change", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [live, hit.s, attempt, hit.plain, hit.kind, hit.t, filters.price]);
  const groups = useMemo(() => {
    const list = live
      ? groupSignals(rows ?? (hit.t ? [hit] : []), filters)
      : groupSignals(
          [
            hit.kind === "price"
              ? (rows?.find(
                  (r) =>
                    r.kind === "price" &&
                    r.frame === hit.frame &&
                    r.t === hit.t,
                ) ?? hit)
              : hit,
          ],
          { [hit.kind]: true },
        );
    if (hit.kind === "depth") {
      const label = ["Order Book 15m", "#ffc565"];
      const same = list.find((row) => row.t === hit.t);
      if (same) same.labels.push(label);
      else list.push({ t: hit.t, labels: [label] });
    }
    return list;
  }, [live, rows, filters, hit]);
  return { filters, choose, groups, failed, retry };
}
export function SignalOptions({ filters, choose }) {
  return (
    <section className="signal-options" aria-label="Tín hiệu trên biểu đồ">
      {Object.entries(types).map(([kind, [label, color]]) => (
        <label key={kind} style={{ "--tone": color }}>
          <input
            type="checkbox"
            checked={filters[kind]}
            onChange={() => choose((old) => ({ ...old, [kind]: !old[kind] }))}
          />
          {label}
        </label>
      ))}
    </section>
  );
}
