import test from "node:test";
import assert from "node:assert/strict";
import { basis } from "../src/modules/basis/basis.js";
import {
  signal,
  merge,
  validateRule,
  M,
  WEEK,
} from "../src/modules/basis/rules.js";
import { storage } from "../src/database/storage.js";

const pump = { enabled: true, up: true, down: true, positive: 5, negative: 5 };
const recovery = {
  enabled: true,
  trigger: -2,
  recover: -2,
  count: 2,
  lookback: 20,
  rise: 3,
};
const seq = (bs, f = 103) =>
  bs.map((b, j) => ({ t: (j + 1) * M, b, f: j === bs.length - 1 ? f : 100 }));
test("Basis Pump: cùng dấu, kể cả đúng ngưỡng, phép trừ theo điểm %", () => {
  for (const [a, b, d] of [
    [1, 6, 5],
    [-1.5, -7, -5.5],
    [-1, -6, -5],
    [-3, -7],
    [1, -6],
    [0, 8],
    [8, 0],
    [-2, 5],
    [6, 11, 5],
  ])
    assert.equal(signal("pump", pump, seq([a, b]))?.delta, d);
  assert.equal(signal("pump", { ...pump, up: false }, seq([1, 7])), undefined);
  assert.equal(
    signal("pump", { ...pump, negative: 8 }, seq([-1, -7])),
    undefined,
  );
});
test("Recovery: tính đáy theo Close, bao gồm 0 và 3%, loại -2%", () => {
  const a = Array(17).fill(-1);
  for (const [b, ok] of [
    [0, true],
    [-1.8, true],
    [-2, false],
    [0.01, false],
  ]) {
    const hit = signal("recovery", recovery, seq([...a, -2, -4, b]));
    assert.equal(!!hit, ok);
    if (hit) {
      assert.equal(hit.count, 2);
      assert.equal(hit.min, -4);
      assert.equal(hit.rise, 3);
    }
  }
  assert.ok(!signal("recovery", recovery, seq([...a, -2, -4, 0], 102.999)));
  const series = seq([...a, -2, -4, 0]);
  series[0].f = 96;
  assert.equal(signal("recovery", recovery, series).low, 96);
});
test("Hồi phục không đủ giá vẫn reset, sau đó cần chuỗi mới", () => {
  const a = [...Array(17).fill(-1), -2.3, -2.8, -3.5, -1.8];
  assert.ok(!signal("recovery", recovery, seq(a, 102.5)));
  assert.ok(!signal("recovery", recovery, seq([...a, -1.2], 105)));
  assert.ok(!signal("recovery", recovery, seq([...a, -3, -1], 105)));
  assert.equal(
    signal("recovery", recovery, seq([...a, -3, -3, -1], 105)).count,
    2,
  );
});
test("Không nối nến bị thiếu, không chia cho Index bằng 0", () => {
  const a = merge(
    [
      [M, 101],
      [2 * M, 80],
      [3 * M, 110],
    ],
    [
      [M, 100],
      [2 * M, 0],
      [3 * M, 100],
    ],
  );
  assert.deepEqual(
    a.map((x) => x.b),
    [1, 10],
  );
  assert.ok(!signal("pump", pump, a));
  const s = seq([...Array(20).fill(-2), -1]);
  s.splice(10, 1);
  assert.ok(!signal("recovery", recovery, s));
});
test("Kiểm tra cấu hình riêng từng hướng", () => {
  assert.throws(() =>
    validateRule("pump", { ...pump, up: false, down: false }),
  );
  assert.throws(() => validateRule("recovery", { ...recovery, count: 1.5 }));
  assert.deepEqual(validateRule("recovery", recovery), recovery);
});
test("Quét M15 +10 giây, bù REST, WS, gia hạn, khởi động lại, hết hạn 7 ngày", async () => {
  const store = storage(":memory:"),
    s = "XUSDT",
    end = 2000 * M;
  let time = end + 9500,
    ws,
    calls = 0;
  const options = {
    spacing: 0,
    now: () => time,
    stream: (names, frame, cb) => {
      ws = cb;
      return { connected: () => 1, stop() {} };
    },
    get: async (path) => {
      if (path === "exchangeInfo")
        return {
          symbols: [
            {
              symbol: s,
              status: "TRADING",
              contractType: "PERPETUAL",
              quoteAsset: "USDT",
            },
          ],
        };
      const q = new URLSearchParams(path.split("?")[1]),
        t = Number(q.get("endTime")) + 1;
      if (q.has("symbol")) calls++;
      return Array.from({ length: +q.get("limit") }, (_, j) => {
        const close = t - j * M;
        return [
          close - M,
          0,
          0,
          0,
          q.has("pair") ? 100 : close < end ? 101 : close === end ? 106 : 111,
          0,
          close - 1,
        ];
      });
    },
  };
  let app = basis(store, options);
  await app.tick();
  assert.equal(calls, 0);
  time += 500;
  await app.tick();
  assert.equal(app.view("pump").rows.length, 1);
  assert.equal(store.list()[0].expires, time + 48 * M);
  const history = await app.chart("pump", s, end, false);
  assert.equal(history.length, 101);
  const first = calls;
  time += M;
  ws(s, { t: end, T: end + M - 1, c: "111" });
  await app.tick();
  assert.equal(calls, first);
  assert.equal(app.view("pump").rows.length, 2);
  assert.equal(store.list()[0].expires, time + 48 * M);
  assert.deepEqual(await app.chart("pump", s, end, false), history);
  store.remove(s);
  app = basis(store, options);
  await app.tick();
  assert.equal(store.list().length, 0);
  assert.equal(app.view("pump").rows.length, 2);
  app.configure("pump", { ...pump, enabled: false });
  app.configure("recovery", { ...recovery, enabled: false });
  time += WEEK;
  await app.tick();
  assert.equal(app.view("pump").rows.length, 0);
  store.db.close();
});
