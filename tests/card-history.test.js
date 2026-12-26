import test from "node:test";
import assert from "node:assert/strict";
import { storage } from "../src/database/storage.js";
import { isReversal } from "../src/modules/orderbook/reversal.js";
import { INTERVAL } from "../src/shared/market.js";

test("red alarm requires opposite nonzero signs in either direction", () => {
  assert.ok(isReversal(-10.59, 27.77));
  assert.ok(isReversal(10.59, -27.77));
  for (const x of [0, undefined, null, NaN, Infinity, -Infinity]) {
    assert.equal(isReversal(x, 12), false);
    assert.equal(isReversal(-12, x), false);
  }
  assert.equal(isReversal(1, 2), false);
  assert.equal(isReversal(-1, -2), false);
});

test("card follows newest snapshot, preserves average on late arrival and resets after removal", (t) => {
  const store = storage(":memory:");
  t.after(() => store.db.close());
  const s = "MEUSDT";
  store.add(s, 0, 0, 0);
  assert.equal(store.cards()[0].latest, null);
  store.record(s, 1, { buy: { total: 120 }, sell: { total: 100 }, mid: 1 });
  assert.deepEqual(store.cards()[0].latest, { t: 1, imb: 20, average: null });
  store.record(s, INTERVAL, {
    onlyAverage: true,
    average: { buy: 125, sell: 100 },
  });
  assert.deepEqual(store.latest(s), { t: INTERVAL, imb: null, average: 25 });
  store.record(s, INTERVAL + 1, {
    mid: 1,
    buy: { total: 100 },
    sell: { total: 150 },
  });
  const latest = store.cards()[0].latest;
  assert.deepEqual(latest, { t: INTERVAL + 1, imb: -50, average: 25 });
  assert.equal(latest.imb, store.history(s, 1).rows[0].imb);
  store.remove(s);
  store.add(s, 0, 0, INTERVAL + 2);
  assert.equal(store.latest(s), null);
});
