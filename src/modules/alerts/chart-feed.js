import { MAX_BARS, chartSteps, combineBars, toBar } from "./chart-values.js";

// One feed per open chart. The history cursor is exclusive, even while a
// live bar is changing. A refresh only requests the recent gap.
export function chartFeed({ hit, frame, live, render, message, progress }) {
  const step = chartSteps[frame],
    abort = new AbortController();
  let bars = [],
    active = true,
    timer,
    reconnect,
    ws,
    push = 0,
    loading = false,
    backfill = false,
    ended = false,
    blocked = false;
  async function read(params) {
    const q = new URLSearchParams({
      s: hit.s,
      t: hit.t,
      kind: hit.kind,
      source: hit.frame || "15m",
      frame,
      live: live ? 1 : 0,
      ...params,
    });
    const r = await fetch("/price-chart?" + q, { signal: abort.signal });
    const data = await r.json();
    if (!r.ok) throw Error(data.error || "Không tải được nến.");
    return data;
  }
  function apply(items, mode, partial) {
    const previous = bars;
    if (mode === "tick" && bars.at(-1)?.time === items[0].time) {
      bars[bars.length - 1] = items[0];
    } else bars = combineBars(bars, items);
    render(bars, previous, mode, partial);
  }
  async function older() {
    if (
      !active ||
      !bars.length ||
      backfill ||
      ended ||
      blocked ||
      bars.length >= MAX_BARS
    )
      return;
    const before = bars[0].time * 1000,
      limit = Math.min(300, MAX_BARS - bars.length);
    backfill = true;
    progress("Đang tải nến cũ…");
    try {
      const data = await read({ before, limit });
      if (!active) return;
      const items = data.bars.filter((b) => b.time * 1000 < before);
      ended = items.length < limit;
      if (items.length) apply(items, "older");
      progress("");
    } catch (e) {
      if (active) {
        blocked = true;
        progress(e.message, true);
      }
    } finally {
      backfill = false;
    }
  }
  function connect() {
    if (!active || !live) return;
    try {
      const stream =
        encodeURIComponent(hit.s.toLowerCase()) + "@kline_" + frame;
      ws = new WebSocket(
        "wss://fstream.binance.com/market/stream?streams=" + stream,
      );
      ws.onmessage = (e) => {
        const last = bars.at(-1);
        if (!active || !last || loading) return;
        let k;
        try {
          k = JSON.parse(e.data).data?.k;
        } catch {
          return;
        }
        if (k?.s !== hit.s || k.i !== frame) return;
        const bar = toBar([k.t, k.o, k.h, k.l, k.c, null, null, k.q], step);
        if (!bar || bar.time < last.time) return;
        if (bar.time > last.time + step / 1000) {
          load();
          return;
        }
        push = Date.now();
        apply([bar], "tick");
        message("");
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
      const last = bars.at(-1);
      const missing = last
        ? Math.floor((Date.now() - last.time * 1000) / step)
        : 0;
      const reset = !last || missing >= 300;
      const data = await read({
        limit: reset ? 300 : Math.max(2, missing + 1),
      });
      if (!active) return;
      if (reset) {
        bars = [];
        ended = data.bars.length < 300;
      }
      apply(data.bars, reset ? "initial" : "refresh", data.partial);
      message("");
    } catch (e) {
      if (active) message(e.message);
    } finally {
      loading = false;
      if (active && live) timer = setTimeout(poll, 5000);
    }
  }
  function poll() {
    if (
      Date.now() - push > 7000 ||
      !bars.length ||
      Date.now() >= bars.at(-1).time * 1000 + step
    )
      load();
    else timer = setTimeout(poll, 5000);
  }
  load();
  connect();
  return {
    older,
    retry() {
      blocked = false;
      older();
    },
    dispose() {
      active = false;
      abort.abort();
      clearTimeout(timer);
      clearTimeout(reconnect);
      ws?.close();
      bars = [];
    },
  };
}
