import test from "node:test";
import assert from "node:assert/strict";
import { candles } from "../src/modules/alerts/candles.js";
import { chartSteps } from "../src/modules/alerts/chart-values.js";
import { storage } from "../src/database/storage.js";
import {
  followPrice,
  followSymbol,
} from "../src/modules/alerts/depth-alerts.js";
import { frames } from "../src/shared/frames.js";
const hour = 3600000,
  t = 10001 * hour;
function sample(path) {
  const q = new URLSearchParams(path.split("?")[1]);
  const step = chartSteps[q.get("interval")],
    n = +q.get("limit");
  const end = Math.floor(+q.get("endTime") / step) * step;
  return Array.from({ length: n }, (_, i) => [
    end - (n - 1 - i) * step,
    100,
    110 + i,
    90,
    101 + i,
  ]);
}
test("Các khung chart dừng đúng tại mốc đóng nến và không nhìn trước", async () => {
  for (const frame of Object.keys(chartSteps)) {
    const step = chartSteps[frame],
      signal = 10004 * hour;
    const { bars, partial } = await candles(
      "BTCUSDT",
      frame,
      signal,
      false,
      sample,
      signal + hour,
    );
    assert.equal(bars.length, 300);
    assert.equal(partial, false);
    assert.equal(bars.at(-1).time * 1000 + step, signal);
  }
});
test("Nến 4h dở dang chỉ dùng 60 phút đã biết tính đến tín hiệu 1h", async () => {
  const { bars, partial } = await candles(
    "ABC",
    "4h",
    t,
    false,
    (path) => {
      const q = new URLSearchParams(path.split("?")[1]);
      if (q.get("interval") === "1m") {
        assert.equal(+q.get("startTime"), 10000 * hour);
        assert.equal(+q.get("endTime"), t - 1);
        assert.equal(+q.get("limit"), 60);
      }
      return [...sample(path), [t, 1, 99999, 1, 99999]];
    },
    t + 8 * hour,
  );
  assert(partial);
  assert.deepEqual(bars.at(-1), {
    time: 10000 * 3600,
    open: 100,
    high: 169,
    low: 90,
    close: 160,
  });
  await assert.rejects(
    candles("ABC", "4h", t, false, (path) => sample(path).slice(1), t),
    /Thiếu/,
  );
});
test("Hiện tại cho phép nến đang chạy, từ chối sai khung hoặc sai mốc", async () => {
  const now = t + 5 * hour + 30000;
  const live = await candles("ABC", "1m", t, true, sample, now);
  assert.equal(live.bars.at(-1).time * 1000, now - 30000);
  await assert.rejects(candles("ABC", "2h", t, true, sample, now));
  await assert.rejects(candles("ABC", "1m", now + hour, true, sample, now));
});
test("Nguồn theo dõi theo từng khung, không trùng, không tái sử dụng sau xóa hoặc hết hạn", () => {
  const store = storage(":memory:");
  try {
    for (const f of Object.keys(frames)) {
      followPrice(store, "ABC", f, t);
      followPrice(store, "ABC", f, t);
    }
    followSymbol(store, "ABC", t);
    assert.deepEqual(
      new Set(store.cards()[0].tags),
      new Set([
        "BASIS",
        ...Object.keys(frames).map((f) => "PUMP " + f.toUpperCase()),
      ]),
    );
    store.remove("ABC");
    store.add("ABC", 0, 0, t);
    assert.deepEqual(store.cards()[0].tags, ["MANUAL"]);
    store.expire(t + 13 * hour);
    followSymbol(store, "ABC", t + 14 * hour);
    assert.deepEqual(store.cards()[0].tags, ["BASIS"]);
  } finally {
    store.db.close();
  }
});
