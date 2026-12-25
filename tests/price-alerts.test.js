import test from "node:test";
import assert from "node:assert/strict";
import { storage } from "../src/database/storage.js";
import { metrics, HOUR, WEEK } from "../src/modules/alerts/metrics.js";
import { priceAlerts } from "../src/modules/alerts/price-alerts.js";
import { frames } from "../src/shared/frames.js";
import { subscribe } from "../src/exchanges/binance/kline-stream.js";
import { WebSocketServer } from "ws";
import { once } from "node:events";

const candle = (start, close = 120) => [
  start,
  100,
  120,
  100,
  close,
  1000,
  start + HOUR - 1,
  100000,
  10,
  500,
  52934,
];
const up = { enabled: true, direction: "up", threshold: 10 };
test("volume percentages before rounding and strict price threshold", () => {
  const x = metrics("BMT", candle(0), up);
  assert.deepEqual(
    [x.buy, x.sell, x.dv].map((n) => n.toFixed(2)),
    ["52.93", "47.07", "5.87"],
  );
  assert.equal(metrics("BMT", candle(0, 110), up), null);
  assert.equal(
    metrics("BMT", candle(0, 89), { ...up, direction: "down" }).change,
    -11,
  );
  const empty = candle(0);
  empty[7] = empty[10] = 0;
  assert.equal(metrics("BMT", empty, up).dv, null);
});
test("server scans only closed hours, resumes without duplicates and expires history", async (t) => {
  const { db } = storage(":memory:");
  t.after(() => db.close());
  let time = 500 * HOUR + 10000;
  const opts = {
    now: () => time,
    spacing: 0,
    stream: () => ({ connected: () => 0, stop() {} }),
    get: async (path) => {
      if (path === "exchangeInfo")
        return {
          symbols: [
            {
              symbol: "BMTUSDT",
              quoteAsset: "USDT",
              contractType: "PERPETUAL",
              status: "TRADING",
            },
          ],
        };
      const q = new URLSearchParams(path.split("?")[1]);
      return Array.from({ length: Number(q.get("limit")) + 1 }, (_, i) =>
        candle(Number(q.get("startTime")) + i * HOUR),
      );
    },
  };
  let a = priceAlerts(db, opts);
  await Promise.all([a.tick(), a.tick()]);
  assert.deepEqual(
    a.view().rows.map((x) => x.t),
    [500 * HOUR],
  );
  time += HOUR - 10001;
  await a.tick();
  assert.equal(a.view().rows.length, 1);
  time += 2001;
  await a.tick();
  assert.equal(a.view().rows.length, 2);
  a = priceAlerts(db, opts);
  await a.tick();
  assert.equal(a.view().rows.length, 2);
  time += WEEK;
  await a.tick();
  assert.equal(a.view().rows.length, 1);
  assert.equal(a.view().rows.at(-1).t, 669 * HOUR);
  a.configure({ ...up, enabled: false });
  time += HOUR;
  await a.tick();
  assert.equal(a.view().rows.length, 1);
});
const info = (symbol) => ({
  symbol,
  quoteAsset: "USDT",
  contractType: "PERPETUAL",
  status: "TRADING",
});
test("nine timeframes, close-only signals, no repeats, REST only for missing, pagination", async (t) => {
  const { db } = storage(":memory:");
  t.after(() => db.close());
  let time = 480 * HOUR + 3000,
    send,
    alerts = 0,
    stops = 0;
  const queries = [];
  const get = async (path) => {
    if (path === "exchangeInfo")
      return { symbols: ["AAAUSDT", "BBBUSDT"].map(info) };
    const q = new URLSearchParams(path.split("?")[1]);
    queries.push(q.get("symbol"));
    const k = candle(+q.get("startTime"));
    k[6] = +q.get("endTime");
    return [k];
  };
  const scanner = priceAlerts(db, {
    get,
    now: () => time,
    spacing: 0,
    notify: () => alerts++,
    stream: (names, f, cb) => {
      send = cb;
      return {
        connected: () => names.length,
        stop() {
          stops++;
        },
      };
    },
  });
  await scanner.tick();
  assert.equal(scanner.view().rows.length, 2);
  assert.throws(() => scanner.configure({ ...up, frame: "7m" }));
  for (const [frame, ms] of Object.entries(frames)) {
    const old = send;
    scanner.configure({ ...up, frame });
    await scanner.tick();
    time = Math.floor(time / ms) * ms + ms;
    const k = {
      i: frame,
      t: time - ms,
      T: time - 1,
      x: false,
      o: 100,
      c: 120,
      q: 100000,
      Q: 52934,
    };
    const before = alerts;
    send("AAAUSDT", k);
    k.x = true;
    old("AAAUSDT", k);
    assert.equal(alerts, before);
    send("AAAUSDT", k);
    send("AAAUSDT", k);
    assert.equal(alerts, before + 1);
    queries.length = 0;
    time += 2000;
    await scanner.tick();
    assert.deepEqual(queries, ["BBBUSDT"]);
    assert.equal(scanner.view().rows[0].frame, frame);
    assert.equal(alerts, before + 2);
  }
  assert.equal(stops, 9);
  assert.equal(scanner.view().pages, 2);
  assert.equal(scanner.view(1).rows.length, 10);
});
test("legacy rows survive and frames with identical close times stay distinct", async (t) => {
  const { db } = storage(":memory:");
  t.after(() => db.close());
  db.exec(
    "CREATE TABLE price_hits(t INTEGER,s TEXT,body TEXT,PRIMARY KEY(t,s));INSERT INTO price_hits VALUES(3600000,'AAAUSDT','{}');",
  );
  const a = priceAlerts(db, { now: () => 3605000 });
  db.exec("INSERT INTO price_hits VALUES(3600000,'5m','AAAUSDT','{}')");
  assert.deepEqual(
    a.view().rows.map((x) => x.frame),
    ["1h", "5m"],
  );
});
test(
  "combined market socket filters open candles and automatically reconnects",
  { timeout: 6000 },
  async (t) => {
    const wss = new WebSocketServer({ host: "127.0.0.1", port: 0 });
    await once(wss, "listening");
    let n = 0;
    wss.on("connection", (ws, req) => {
      assert.equal(req.url, "/market/stream?streams=aaausdt@kline_15m");
      const send = (x) =>
        ws.send(
          JSON.stringify({
            data: { e: "kline", s: "AAAUSDT", k: { i: "15m", x } },
          }),
        );
      send(false);
      if (!n++) ws.close();
      else send(true);
    });
    let sub;
    t.after(() => {
      sub.stop();
      wss.close();
    });
    const k = await new Promise((resolve) => {
      sub = subscribe(
        ["AAAUSDT"],
        "15m",
        (s, k) => resolve(k),
        "ws://127.0.0.1:" + wss.address().port + "/market/stream?streams=",
      );
    });
    assert.equal(n, 2);
    assert.equal(k.x, true);
    assert.equal(sub.connected(), 1);
  },
);
test("600 coin snapshot, skipped hours after restart, websocket coverage and missing symbols", async (t) => {
  const { db } = storage(":memory:");
  t.after(() => db.close());
  const symbols = Array.from({ length: 600 }, (_, i) =>
    info("COIN" + i + "USDT"),
  );
  let time = 500 * HOUR + 30000,
    send,
    requests = 0;
  const opts = {
    now: () => time,
    spacing: 0,
    stream: (list, f, cb) => {
      send = cb;
      return { stop() {}, connected: () => 600 };
    },
    get: async (path) => {
      if (path === "exchangeInfo") return { symbols };
      const q = new URLSearchParams(path.split("?")[1]);
      requests++;
      assert.equal(q.get("limit"), "1");
      assert.equal(
        Number(q.get("startTime")),
        Math.floor(time / HOUR) * HOUR - HOUR,
      );
      return [candle(+q.get("startTime"))];
    },
  };
  let a = priceAlerts(db, opts);
  await a.tick();
  assert.equal(requests, 600);
  time += HOUR;
  for (const { symbol } of symbols.slice(0, 598))
    send(symbol, {
      x: true,
      i: "1h",
      t: 500 * HOUR,
      T: 501 * HOUR - 1,
      o: 100,
      c: 105,
      q: 30,
      Q: 20,
    });
  await a.tick();
  assert.equal(requests, 602);
  a.stop();
  time += 5 * HOUR;
  a = priceAlerts(db, opts);
  await a.tick();
  assert.equal(requests, 1202);
  assert.equal(a.view().rows.length, 1202);
  assert.equal(a.view().rows[0].t, 506 * HOUR);
});
