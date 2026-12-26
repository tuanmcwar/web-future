import test from "node:test";
import assert from "node:assert/strict";
import { storage } from "../src/database/storage.js";
import { INTERVAL as T, TTL } from "../src/shared/market.js";
import {
  depthAlerts,
  followPrice,
} from "../src/modules/alerts/depth-alerts.js";
import { priceAlerts } from "../src/modules/alerts/price-alerts.js";
import { HOUR } from "../src/modules/alerts/metrics.js";

const s = "BMTUSDT";
function setup(t) {
  const store = storage(":memory:");
  t.after(() => store.db.close());
  return { store, d: depthAlerts(store) };
}
test("Đảo dấu, chỉ hai mốc liên tiếp, không gia hạn", (t) => {
  const { store, d } = setup(t);
  store.add(s, 0, 0, 0);
  for (const [i, buy, sell, hit] of [
    [0, 90, 100, false],
    [1, 150, 100, false],
    [2, 100, 151, true],
    [3, 100, 110, false],
    [4, 151, 100, true],
    [5, 190, 100, false],
    [7, 100, 300, false],
    [8, 100, 100, false],
    [9, 180, 100, false],
  ]) {
    store.record(s, i * T, {
      buy: { total: buy, range: 5 },
      sell: { total: sell, range: 5 },
    });
    assert.equal(d.evaluate(s, i * T), hit);
    assert.equal(d.evaluate(s, i * T), false);
  }
  assert.equal(store.list()[0].expires, TTL);
  assert.equal(d.view(0, T * 9).rows.length, 2);
  assert.equal(d.view(0, T * 9).rows[0].before, -10);
  assert.equal(d.view(0, T * 9).rows[0].imb, 51);
  store.remove(s);
  assert.equal(d.evaluate(s, T * 10), false);
});
test("Average hoàn chỉnh, lọc hướng và lưu cài đặt", (t) => {
  const { store, d } = setup(t);
  store.add(s, 0, 0, 0);
  const rule = {
    enabled: true,
    mode: "average",
    direction: "buy",
    threshold: 50,
  };
  d.configure(rule);
  const next = depthAlerts(store);
  assert.deepEqual(next.view().rule, rule);
  for (const [i, buy, count, hit] of [
    [1, 70, 899, false],
    [2, 210, 900, false],
    [3, 70, 900, false],
    [4, 201, 900, true],
  ]) {
    store.record(s, i * T, {
      onlyAverage: true,
      average: { buy, sell: 100, count, end: i * T },
    });
    assert.equal(next.evaluate(s, i * T), hit);
  }
  assert.equal(
    next.view(0, T * 4).rows[0].imb,
    store.history(s, 1).rows[0].average.imb,
  );
});
test("Fresh price hits on every timeframe track or renew, no replay after manual removal and restart", async (t) => {
  const { store } = setup(t);
  let time = 100 * HOUR + 2000;
  const opts = {
    now: () => time,
    spacing: 0,
    stream: () => ({ stop() {}, connected: () => 0 }),
    follow: (...args) => followPrice(store, ...args),
    get: async (path) => {
      if (path === "exchangeInfo")
        return {
          symbols: [
            {
              symbol: s,
              quoteAsset: "USDT",
              contractType: "PERPETUAL",
              status: "TRADING",
            },
          ],
        };
      const q = new URLSearchParams(path.split("?")[1]);
      return [
        [
          +q.get("startTime"),
          100,
          0,
          0,
          120,
          0,
          +q.get("endTime"),
          10000,
          0,
          0,
          5000,
        ],
      ];
    },
  };
  let a = priceAlerts(store.db, opts);
  await a.tick();
  assert.equal(store.list()[0].expires, time + TTL);
  store.move(s, 15, 35);
  store.record(s, time, { mid: 10 });
  time += HOUR;
  await a.tick();
  assert.deepEqual(
    { ...store.list()[0] },
    { s, x: 15, y: 35, expires: time + TTL },
  );
  assert.equal(store.history(s, 1).n, 1);
  store.remove(s);
  a.stop();
  a = priceAlerts(store.db, opts);
  await a.tick();
  assert.equal(store.list().length, 0);
  time += HOUR;
  await a.tick();
  assert.equal(store.list().length, 1);
  store.remove(s);
  a.configure({ ...a.view().rule, frame: "15m" });
  time += T;
  await a.tick();
  assert.deepEqual(store.cards()[0].tags, ["PUMP 15M"]);
  assert.equal(a.view().rows[0].frame, "15m");
});
test("50 coin limit does not prevent renewals", (t) => {
  const { store } = setup(t);
  for (let i = 0; i < 50; i++)
    assert.equal(followPrice(store, "C" + i, "1h", 5), "added");
  assert.equal(followPrice(store, s, "1h", 6), "full");
  assert.equal(followPrice(store, "C1", "1h", 6), "renewed");
  assert.equal(new Set(store.list().map((c) => c.x + "," + c.y)).size, 50);
});
