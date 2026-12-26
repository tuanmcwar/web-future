import test from "node:test";
import assert from "node:assert/strict";
import {
  signalIndex,
  closeChange,
  measureValues,
  combineBars,
  chartSteps,
} from "../src/modules/alerts/chart-values.js";
import { chartFeed } from "../src/modules/alerts/chart-feed.js";
import { candles } from "../src/modules/alerts/candles.js";

const step = chartSteps["15m"],
  t = Date.UTC(2026, 11, 26, 2);
const rows = [1, 0].map((n, i) => ({
  time: (t - n * step) / 1000,
  close: 100 + 10 * i,
  volume: 20 + i,
}));
test("09:00 VN follows 08:45 even when no 09:00 candle exists yet", () => {
  assert.equal(signalIndex(rows.slice(0, 1), t, step), 1);
  assert.equal(signalIndex(rows, t, step), 1);
  assert.equal(
    signalIndex([{ time: (t - 7200000) / 1000 }], t, chartSteps["4h"]),
    0.5,
  );
  assert.equal(signalIndex(rows, t - 2 * step, step), null);
});
test("legend compares closes and ruler uses directional prices and chronological volume", () => {
  assert.equal(closeChange(rows[1], rows[0]), 10);
  assert.equal(closeChange(rows[0]), null);
  const a = { time: rows[0].time, price: 100 },
    b = { time: rows[1].time, price: 80 };
  assert.deepEqual(measureValues(rows, a, b), {
    start: 0,
    end: 1,
    count: 1,
    seconds: 900,
    volume: 20,
    delta: -20,
    percent: -20,
  });
  assert.equal(measureValues(rows, b, a).percent, 25);
  assert.equal(measureValues(rows, b, a).volume, 20);
  assert.equal(
    measureValues(
      rows.map(({ time }) => ({ time })),
      b,
      a,
    ).volume,
    null,
  );
  assert.equal(combineBars(rows, [{ ...rows[1], close: 120 }]).length, 2);
  assert.equal(combineBars(rows, [{ ...rows[1], close: 120 }])[1].close, 120);
});
test("exclusive history cursor, partial volume, server limits", async () => {
  const get = async (url) => {
    const q = new URLSearchParams(url.split("?")[1]),
      end = Number(q.get("endTime"));
    const interval = chartSteps[q.get("interval")];
    return Array.from({ length: +q.get("limit") }, (_, i) => [
      end + 1 - (+q.get("limit") - i) * interval,
      100,
      102,
      98,
      101,
      0,
      0,
      "12.5",
    ]);
  };
  const fetchPage = (opts) =>
    candles("BTCUSDT", "15m", t + 120000, false, get, t + 180000, opts);
  const { bars } = await fetchPage({ limit: 3 });
  assert.equal(bars.length, 3);
  assert.equal(bars.at(-1).volume, 25);
  const before = bars[0].time * 1000;
  assert.equal(
    (await fetchPage({ before, limit: 100 })).bars.at(-1).time,
    (before - step) / 1000,
  );
  await assert.rejects(fetchPage({ before: before + 1 }));
  await assert.rejects(fetchPage({ limit: 301 }));
});
test("one concurrent page at a time, 300/600/900/1000 cap, abort on close", async (ctx) => {
  const counts = [],
    requests = [];
  let signal;
  ctx.mock.method(globalThis, "fetch", async (url, opts) => {
    signal = opts.signal;
    const q = new URLSearchParams(url.split("?")[1]);
    const before = Number(q.get("before") || t),
      limit = Number(q.get("limit"));
    requests.push(limit);
    return {
      ok: true,
      json: async () => ({
        bars: Array.from({ length: limit }, (_, i) => ({
          time: (before - (limit - i) * step) / 1000,
        })),
      }),
    };
  });
  const feed = chartFeed({
    hit: { s: "BTCUSDT", kind: "price", frame: "1h", t },
    frame: "15m",
    live: false,
    render: (bars) => counts.push(bars.length),
    message() {},
    progress() {},
  });
  await new Promise((resolve) => setImmediate(resolve));
  for (let i = 0; i < 5; i++) await Promise.all([feed.older(), feed.older()]);
  feed.dispose();
  assert.equal(signal.aborted, true);
  assert.deepEqual(counts, [300, 600, 900, 1000]);
  assert.deepEqual(requests, [300, 300, 300, 100]);
});
