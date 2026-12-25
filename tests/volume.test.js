import { test } from "node:test";
import assert from "node:assert/strict";
import { periods } from "../src/modules/volume/periods.js";

const end = 200 * 900000;
const candles = Array.from({ length: 193 }, (_, i) => [
  end - i * 900000,
  i === 0 ? 9999 : i <= 96 ? 2 : 1,
]);
test("Bốn khung dùng nến đóng, không cộng trùng và đúng kỳ trước", () => {
  const p = periods([...candles, candles[1]], end);
  assert.deepEqual(p[24], [192, 96]);
  for (const n of [1, 4, 12]) assert.deepEqual(p[n], [n * 8, n * 8]);
});
test("Nến thiếu khác Volume bằng 0", () => {
  assert.deepEqual(periods(candles.slice(2), end)[1], [null, 8]);
  assert.deepEqual(
    periods(
      candles.map(([t]) => [t, 0]),
      end,
    )[1],
    [0, 0],
  );
});
