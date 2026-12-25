import test from "node:test";
import assert from "node:assert/strict";
import { flow, ratios } from "../src/modules/analytics/transform.js";
import { analytics } from "../src/modules/analytics/analytics.js";

const candle = (t, v, b) => [
  t,
  0,
  0,
  0,
  "1.05",
  999,
  t + 99,
  String(v),
  99,
  99,
  String(b),
];
test("Taker theo USDT và tích lũy từ cũ đến mới", () => {
  const d = flow([candle(100, 1000, 300), candle(0, 1000, 650)], 120);
  assert.equal(d.rows[1].sell, 350);
  assert.equal(d.rows[1].delta, 300);
  assert.equal(d.rows[1].pct, 30);
  assert.equal(d.rows[0].cvd, -100);
  assert.equal(d.rows[0].live, true);
  assert.equal(d.rows[1].live, false);
});
test("Volume 0 không sinh NaN, từ chối khối lượng lỗi", () => {
  assert.equal(flow([candle(0, 0, 0)], 50).rows[0].pct, null);
  assert.throws(() => flow([candle(0, 1, 2)], 50));
});
test("Cửa sổ 100 nến đóng cộng nến hiện tại", () => {
  const bars = Array.from({ length: 105 }, (_, i) => candle(i * 100, 10, 7));
  assert.equal(flow(bars, 10450).rows[0].cvd, 404);
  assert.equal(flow(bars, 10500).rows[0].cvd, 400);
});
test("Ghép Long/Short theo timestamp, thiếu mốc giữ null", () => {
  const bar = (timestamp) => ({
    timestamp,
    longAccount: "0.627",
    shortAccount: "0.373",
  });
  const { rows } = ratios([[bar(1), bar(2)], [bar(1)], [bar(2)]]);
  assert.equal(rows[0].t, 2);
  assert.equal(rows[0].values[1], null);
  assert.equal(rows[1].values[2], null);
  assert.equal(rows[0].values[2].long, 62.7);
});
test("Không nhận tham số ngoài danh sách", () => {
  assert.throws(() => analytics("BMTUSDT", "flow", "7d"));
  assert.throws(() => analytics("BMTUSDT", "anything", "15m"));
});
