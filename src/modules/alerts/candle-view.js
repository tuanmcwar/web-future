import {chartColor} from "../../shared/themes.js";
import {
  createChart,
  CandlestickSeries,
  CrosshairMode,
} from "lightweight-charts";
import { chartSteps, signalIndex } from "./chart-values.js";
import { precision, paintLegend } from "./legend.js";
import { vietnamIso } from "../../shared/format.js";
import { chartFeed } from "./chart-feed.js";
import { attachRuler } from "./ruler.js";

const vn = (t) => vietnamIso(t * 1000);
export const stamp = (t) =>
  vn(t).slice(8, 10) + "/" + vn(t).slice(5, 7) + " " + vn(t).slice(11, 16);
export function mountChart({
  plot,
  hit,
  frame,
  live,
  button,
  message,
  progress,
  onMode,
  onBars,
}) {
  const step = chartSteps[frame],
    el = plot.querySelector(".price-host"),
    mark = plot.querySelector(".price-marker"),
    info = plot.parentElement.querySelector(".price-legend span");
  const chart = createChart(el, {
    autoSize: true,
    handleScale: false,
    handleScroll: false,
    layout: {
      background: { color: chartColor("inset") },
      textColor: chartColor("muted"),
      fontFamily: "Inter, sans-serif",
      attributionLogo: false,
    },
    grid: {
      vertLines: { color: chartColor("grid") },
      horzLines: { color: chartColor("grid") },
    },
    crosshair: { mode: CrosshairMode.Normal },
    rightPriceScale: {
      borderColor: chartColor("line"),
      scaleMargins: { top: 0.16, bottom: 0.08 },
    },
    localization: { locale: "vi-VN", timeFormatter: stamp },
    timeScale: {
      timeVisible: true,
      secondsVisible: false,
      borderColor: chartColor("line"),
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
  const scale = chart.timeScale(),
    events = new AbortController();
  const opts = { capture: true, signal: events.signal };
  let bars = [],
    digits = 2,
    hover = null,
    enabled = false,
    frameId,
    active = true;
  function activate(v) {
    if (enabled === v) return;
    enabled = v;
    plot.parentElement.classList.toggle("interactive", v);
    chart.applyOptions({ handleScroll: v, handleScale: v });
  }
  plot.addEventListener("click", () => activate(true), opts);
  plot.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Enter") activate(true);
    },
    opts,
  );
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!plot.contains(e.target) && !button.contains(e.target))
        activate(false);
    },
    opts,
  );
  plot.addEventListener(
    "wheel",
    (e) => {
      if (!enabled || e.ctrlKey || e.metaKey) e.stopPropagation();
    },
    { ...opts, passive: true },
  );
  const ruler = attachRuler({
    plot,
    chart,
    series,
    rows: () => bars,
    digits: () => digits,
    onMode,
    activate,
    button,
  });
  function legend() {
    if (!bars.length) return;
    paintLegend(info, bars, hover, digits);
  }
  chart.subscribeCrosshairMove((e) => {
    hover = e.seriesData.get(series)?.time ?? null;
    legend();
  });
  function paint() {
    frameId = 0;
    if (!active || !bars.length) return;
    const idx = signalIndex(bars, hit.t, step);
    const left =
      idx == null ? null : scale.logicalToCoordinate(Math.floor(idx));
    const right =
      idx == null ? null : scale.logicalToCoordinate(Math.ceil(idx));
    const x =
      left == null || right == null ? null : left + (right - left) * (idx % 1);
    mark.hidden = x == null || x < 0 || x > scale.width();
    if (!mark.hidden) {
      mark.style.left = x + "px";
      mark.style.bottom = scale.height() + "px";
      mark.classList.toggle("left-label", x > scale.width() - 150 && x > 125);
    }
    ruler.draw();
  }
  function schedule() {
    if (active && !frameId) frameId = requestAnimationFrame(paint);
  }
  function render(next, old, mode, partial) {
    const last = next.at(-1),
      initial = mode === "initial";
    const range = scale.getVisibleLogicalRange();
    bars = next;
    if (mode !== "tick" || next.length !== old.length) {
      const d = precision(bars);
      if (initial || d !== digits) {
        digits = d;
        series.applyOptions({
          priceFormat: { type: "price", precision: d, minMove: 10 ** -d },
        });
      }
    }
    if (mode === "tick" && old[0].time === next[0].time) series.update(last);
    else {
      series.setData(next);
      if (initial) scale.scrollToPosition(5, false);
      else if (range) {
        // Restore the same candle under the pointer when prepending history.
        const anchor = next.findIndex((b) => b.time === old[0].time);
        const shift =
          anchor >= 0 ? anchor : -old.findIndex((b) => b.time === next[0].time);
        if (mode === "older" || range.to < old.length - 1)
          scale.setVisibleLogicalRange({
            from: range.from + shift,
            to: range.to + shift,
          });
        else if (next.at(-1).time > old.at(-1).time)
          scale.setVisibleLogicalRange({
            from: range.from + next.length - old.length,
            to: range.to + next.length - old.length,
          });
      }
    }
    if (initial || mode === "older" || next.length !== old.length)
      onBars(next, partial);
    legend();
    schedule();
  }
  const feed = chartFeed({ hit, frame, live, render, message, progress });
  scale.subscribeVisibleLogicalRangeChange((range) => {
    schedule();
    if (enabled && range && range.from <= 50) feed.older();
  });
  scale.subscribeSizeChange(schedule);
  plot.addEventListener(
    "pointermove",
    (e) => {
      if (e.buttons) schedule();
    },
    opts,
  );
  plot.addEventListener("pointerup", schedule, opts);
  return {
    retry: feed.retry,
    dispose() {
      active = false;
      events.abort();
      feed.dispose();
      ruler.dispose();
      cancelAnimationFrame(frameId);
      chart.remove();
      bars = [];
    },
  };
}
