import { chartColor } from "../../shared/themes.js";
import { precision, paintLegend } from "../alerts/legend.js";
import React, { useEffect, useRef, useState } from "react";
import {
  CrosshairMode,
  CandlestickSeries,
  createChart,
} from "lightweight-charts";
import { attachRuler } from "../alerts/ruler.js";
import { combineBars } from "../alerts/chart-values.js";
import { time } from "./model.js";

export function useQuote(symbol, frame, selection, mode) {
  const [result, put] = useState({});
  const anchor = useRef({});
  const id = mode + ":" + symbol + ":" + selection;
  const key = id + frame;
  useEffect(() => {
    let timer,
      bars = [],
      last = 0;
    const ctl = new AbortController();
    async function load() {
      if (!document.hidden) {
        try {
          const tick = Date.now() - last < 30000;
          const q = new URLSearchParams({ s: symbol, frame, mode });
          q.set("at", selection);
          if (tick) q.set("tick", "1");
          const r = await fetch("/trade-market?" + q, { signal: ctl.signal });
          const d = await r.json();
          if (!r.ok || !d.bars?.length)
            throw Error(d.error || "Không lấy được nến.");
          if (ctl.signal.aborted) return;
          if (anchor.current.id !== id)
            anchor.current = { id, anchor: d.anchor, close: d.close };
          bars = tick ? combineBars(bars, d.bars).slice(-300) : d.bars;
          last = Date.now();
          put({ ...anchor.current, key, bars, last });
        } catch (e) {
          if (!ctl.signal.aborted)
            put((prev) => ({
              ...(prev.key === key ? prev : {}),
              key,
              error: e.message,
            }));
        }
      }
      if (!ctl.signal.aborted) timer = setTimeout(load, 10000);
    }
    load();
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [key]);
  return result.key === key ? result : {};
}

export function Chart({ bars, order, info, button, arm }) {
  const plot = useRef(),
    view = useRef(),
    data = useRef(bars);

  useEffect(() => {
    let digits = precision(bars);
    let hover = null;
    const legend = () => paintLegend(info.current, data.current, hover, digits);
    const chart = createChart(plot.current.firstChild, {
      crosshair: { mode: CrosshairMode.Normal },
      autoSize: true,
      layout: {
        background: { color: "transparent" },
        textColor: chartColor("muted"),
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: chartColor("grid") },
        horzLines: { color: chartColor("grid") },
      },
      timeScale: {
        timeVisible: true,
        rightOffset: 8,
        barSpacing: 8,
        tickMarkFormatter: (t) => time(t * 1000),
      },
      localization: {
        timeFormatter: (t) =>
          new Date(t * 1000).toLocaleString("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh",
          }),
      },
    });
    const series = chart.addSeries(CandlestickSeries, {
      priceFormat: { type: "price", precision: digits, minMove: 10 ** -digits },
      upColor: "#49d5ab",
      wickUpColor: "#49d5ab",
      downColor: "#ff7188",
      wickDownColor: "#ff7188",
      borderVisible: false,
    });
    const ruler = attachRuler({
      plot: plot.current,
      chart,
      series,
      rows: () => data.current,
      digits: () => digits,
      onMode: arm,
      activate: () => {},
      button: button.current,
    });
    chart.timeScale().subscribeVisibleLogicalRangeChange(ruler.draw);
    chart.subscribeCrosshairMove((e) => {
      hover = e.seriesData.get(series)?.time ?? null;
      legend();
    });
    view.current = {
      series,
      ruler,
      legend,
      setPrecision(next) {
        if (next !== digits) {
          digits = next;
          series.applyOptions({
            priceFormat: {
              type: "price",
              precision: next,
              minMove: 10 ** -next,
            },
          });
        }
      },
    };
    return () => {
      ruler.dispose();
      arm(false);
      view.current = null;
      chart.remove();
    };
  }, []);
  useEffect(() => {
    data.current = bars;
    view.current.setPrecision(precision(bars));
    view.current.series.setData(bars);
    view.current.ruler.draw();
    view.current.legend();
  }, [bars]);
  useEffect(() => {
    const { series } = view.current;
    const levels = order
      ? [
          ["TP", order.tp, "#48d7ad"],
          ["Entry", order.entry, chartColor("accent")],
          ["SL", order.sl, "#ff7087"],
        ]
      : [];
    const lines = levels.map(([title, price, color]) =>
      series.createPriceLine({
        title,
        price,
        color,
        lineStyle: 2,
        lineWidth: 1,
      }),
    );
    return () =>
      view.current && lines.forEach((l) => series.removePriceLine(l));
  }, [order?.entry, order?.tp, order?.sl]);
  return (
    <>
      <div className="price-plot" ref={plot}>
        <div className="price-host" />
        <div hidden className="ruler-region" />
        <div hidden className="ruler-card">
          <output />
          <button>×</button>
        </div>
      </div>
    </>
  );
}
