import React, { useEffect, useState, useRef } from "react";
import {
  createChart,
  CandlestickSeries,
  CrosshairMode,
} from "lightweight-charts";
import { chartSteps, toBar } from "./chart-values.js";
import { signed, volume } from "./format.js";
import { vietnamIso } from "../../shared/format.js";
import "./price-chart.css";

const vn = (t) => vietnamIso(t * 1000);
const stamp = (t) =>
  vn(t).slice(8, 10) + "/" + vn(t).slice(5, 7) + " " + vn(t).slice(11, 16);
const fields = ["open", "high", "low", "close"];
function precision(bars) {
  return Math.min(
    12,
    Math.max(
      2,
      ...bars.flatMap((b) =>
        fields.map((k) => {
          const [m, e] = String(b[k]).split("e");
          return (m.split(".")[1]?.length || 0) - Number(e || 0);
        }),
      ),
    ),
  );
}
function Plot({ hit, frame, live }) {
  const host = useRef(),
    marker = useRef(),
    legend = useRef();
  const [message, setMessage] = useState("Đang tải nến…"),
    [partial, setPartial] = useState(false),
    [retry, bump] = useState(0);
  useEffect(() => {
    const step = chartSteps[frame],
      el = host.current,
      mark = marker.current,
      info = legend.current;
    const target = (Math.floor((hit.t - 1) / step) * step) / 1000;
    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { color: "#11111c" },
        textColor: "#aaa6bc",
        fontFamily: "Inter, sans-serif",
        attributionLogo: true,
      },
      grid: {
        vertLines: { color: "#242433" },
        horzLines: { color: "#242433" },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: {
        borderColor: "#343246",
        scaleMargins: { top: 0.16, bottom: 0.08 },
      },
      localization: { locale: "vi-VN", timeFormatter: stamp },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        borderColor: "#343246",
        rightOffset: 5,
        barSpacing: Math.max(7, Math.min(19, el.clientWidth / 68)),
        tickMarkFormatter: (t, type) =>
          type <= 2 ? stamp(t).slice(0, 5) : vn(t).slice(11, 16),
      },
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#35d4a7",
      downColor: "#fb647c",
      wickUpColor: "#35d4a7",
      wickDownColor: "#fb647c",
      borderVisible: false,
    });
    let last,
      hover,
      digits,
      active = true,
      ws,
      reconnect,
      timer,
      push = 0,
      loading = false;
    const abort = new AbortController();
    function legendText(b) {
      if (!b) return;
      info.textContent = fields
        .map((k) => k[0].toUpperCase() + " " + b[k].toFixed(digits))
        .join("   ");
      info.className = b.close >= b.open ? "green" : "red";
    }
    chart.subscribeCrosshairMove((e) => {
      hover = e.seriesData.get(series);
      legendText(hover || last);
    });
    const scale = chart.timeScale();
    function position() {
      const x = scale.timeToCoordinate(target);
      if (x == null || x < 0 || x > scale.width()) {
        mark.hidden = true;
        return;
      }
      mark.hidden = false;
      mark.style.left = x + "px";
      mark.style.bottom = scale.height() + "px";
      mark.classList.toggle("left-label", x > scale.width() - 145);
    }
    scale.subscribeVisibleLogicalRangeChange(position);
    scale.subscribeSizeChange(position);
    function connect() {
      if (!active || !live) return;
      try {
        const stream =
          encodeURIComponent(hit.s.toLowerCase()) + "@kline_" + frame;
        ws = new WebSocket(
          "wss://fstream.binance.com/market/stream?streams=" + stream,
        );
        ws.onmessage = (e) => {
          if (!active || !last || loading) return;
          let k;
          try {
            k = JSON.parse(e.data).data?.k;
          } catch {
            return;
          }
          if (k?.s !== hit.s || k.i !== frame) return;
          const b = toBar([k.t, k.o, k.h, k.l, k.c], step);
          if (!b || b.time < last.time) return;
          if (b.time > last.time + step / 1000) {
            load();
            return;
          }
          push = Date.now();
          last = b;
          series.update(b);
          if (!hover) legendText(b);
          setMessage("");
        };
        ws.onclose = () => {
          if (active) reconnect = setTimeout(connect, 8000);
        };
      } catch {
        if (active) reconnect = setTimeout(connect, 10000);
      }
    }
    async function load() {
      if (!active || loading) return;
      clearTimeout(timer);
      loading = true;
      try {
        const q = new URLSearchParams({
          s: hit.s,
          t: hit.t,
          source: hit.frame,
          frame,
          live: live ? 1 : 0,
        });
        const r = await fetch("/price-chart?" + q, { signal: abort.signal });
        const data = await r.json();
        if (!active) return;
        if (!r.ok) throw Error(data.error || "Không tải được nến.");
        const bars = data.bars,
          initial = !last;
        digits = precision(bars);
        series.applyOptions({
          priceFormat: {
            type: "price",
            precision: digits,
            minMove: 10 ** -digits,
          },
        });
        last = bars.at(-1);
        series.setData(bars);
        if (initial) scale.scrollToPosition(5, false);
        legendText(hover || last);
        setPartial(data.partial);
        setMessage("");
        position();
      } catch (e) {
        if (active) setMessage(e.message);
      } finally {
        loading = false;
        if (active && live) timer = setTimeout(poll, 5000);
      }
    }
    function poll() {
      if (
        Date.now() - push > 7000 ||
        !last ||
        Date.now() >= last.time * 1000 + step
      )
        load();
      else timer = setTimeout(poll, 5000);
    }
    setMessage("Đang tải nến…");
    load();
    connect();
    return () => {
      active = false;
      abort.abort();
      clearTimeout(timer);
      clearTimeout(reconnect);
      ws?.close();
      chart.remove();
    };
  }, [frame, live, hit, retry]);
  return (
    <>
      <div className="price-canvas">
        <div className="price-legend">
          <strong>
            {hit.s} · {frame}
          </strong>
          <span ref={legend} />
        </div>
        <div className="price-plot">
          <div className="price-host" ref={host} />
          <div className="price-marker" ref={marker} hidden>
            <b>Cảnh báo {hit.frame}</b>
            <span>{stamp(hit.t / 1000)}</span>
          </div>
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
          Binance Futures · Giờ VN{" "}
          {partial ? "· Nến cuối tính đến lúc cảnh báo" : ""}
        </span>
        <a href="https://www.tradingview.com/" target="_blank" rel="noreferrer">
          Lightweight Charts™ © 2026 TradingView, Inc.
        </a>
      </div>
    </>
  );
}
export function PriceChart({ hit }) {
  const [live, mode] = useState(false),
    [frame, select] = useState(
      Object.hasOwn(chartSteps, hit.frame) ? hit.frame : "15m",
    );
  return (
    <>
      <div className="row basis-tools price-tools">
        <div>
          {["Lúc cảnh báo", "Hiện tại"].map((v, i) => (
            <button
              key={v}
              aria-pressed={live === !!i}
              onClick={() => mode(!!i)}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="basis-metrics">
          <div>
            Giá {hit.frame}
            <b className={hit.change > 0 ? "green" : "red"}>
              {signed(hit.change)}
            </b>
          </div>
          <div>
            Vol {hit.frame}
            <b>${volume.format(hit.vol)}</b>
          </div>
        </div>
        <div>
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
      <Plot key={frame + live} hit={hit} frame={frame} live={live} />
    </>
  );
}
