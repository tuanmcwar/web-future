import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { demoKeys, inspectDemo } from "../src/modules/trade/demo-keys.js";
import { market } from "../src/modules/trade/market.js";
import {
  defaults,
  settings,
  plan,
  target,
} from "../src/modules/trade/model.js";
test("Trade giữ giá đóng M15 tại ranh giới và khi chuyển 1h", async () => {
  const end = Date.UTC(2026, 11, 26, 7, 30);
  for (const t of [end, end + 899999]) {
    const result = await market("BTCUSDT", "1h", t, 300, async (url) => {
      if (url.includes("interval=1h")) return [[end - 1800000, 1, 5, 1, 5]];
      assert.ok(url.includes("endTime=" + (end - 1)));
      return [[end - 900000, 1, 5, 1, 3]];
    });
    assert.equal(result.close, 3);
    assert.equal(result.anchor, end);
  }
  const result = await market("BTCUSDT", "15m", end, 300, async () => [
    [end - 900000, 1, 5, 1, 3],
    [end, 3, 5, 1, 5],
  ]);
  assert.equal(result.close, 3);
});
test("Trade LONG/SHORT, giới hạn và giá không hợp lệ", () => {
  const p = plan("LONG", 100, defaults);
  assert.deepEqual([p.tp, p.sl, p.qty], [105, 90, 2]);
  const s = plan("SHORT", 100, defaults);
  assert.deepEqual([s.tp, Math.round(s.sl)], [95, 110]);
  assert.equal(plan("SHORT", 0, defaults), null);
  assert.throws(() => settings({ ...defaults, margin: 101 }));
});
test("Demo chỉ GET tài khoản, lệnh thường và lệnh điều kiện", async () => {
  let calls = 0;
  const result = await inspectDemo(
    { key: "example", secret: "example" },
    true,
    async (url, options) => {
      calls++;
      assert.equal(options.method, "GET");
      assert.equal(new URL(url).hostname, "demo-fapi.binance.com");
      return {
        ok: true,
        json: async () =>
          url.endsWith("/time")
            ? { serverTime: Date.now() }
            : url.includes("/account?")
              ? {
                  positions: [{ positionAmt: "0" }, { positionAmt: "-1" }],
                  assets: [],
                }
              : [{}],
      };
    },
  );
  assert.equal(calls, 4);
  assert.deepEqual(result, { positions: 1, orders: 2 });
});
test("Demo lưu có mã hóa, giữ tài khoản cũ khi lỗi, kiểm tra phiên và cảnh báo trước khi gỡ", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    "CREATE TABLE users(user_id INTEGER PRIMARY KEY); INSERT INTO users VALUES(1)",
  );
  const owner = { db, userId: 1 },
    env = { TRADING_MASTER_KEY: "ab".repeat(32) };
  const input = {
    op: "tradeSave",
    revision: "",
    key: "abcdef12".repeat(4),
    secret: "secret12".repeat(4),
  };
  const ok = () => true;
  const keys = demoKeys(owner, env, async (p, full) => {
    if (p.key !== input.key) throw Error("bad");
    if (full) return { positions: 2, orders: 1 };
  });
  await assert.rejects(demoKeys(owner, {}).handle(input, ok));
  await assert.rejects(keys.handle(input, () => false));
  const saved = await keys.handle(input, ok);
  assert.ok(saved.configured);
  const row = db.prepare("SELECT * FROM trading_demo_keys").get();
  for (const x of [input.key, input.secret])
    assert.ok(!JSON.stringify({ saved, row }).includes(x));
  await assert.rejects(keys.handle(input, ok));
  const revision = saved.revision;
  await assert.rejects(
    keys.handle({ ...input, key: "wrongkey".repeat(4), revision }, ok),
  );
  const removal = { op: "tradeRemove", revision };
  const { warning } = await keys.handle(removal, ok);
  assert.match(warning, /2 vị thế/);
  assert.deepEqual(keys.status(), saved);
  assert.equal(
    (await keys.handle({ ...removal, ack: warning }, ok)).configured,
    false,
  );
  db.close();
});

import { paintLegend, precision } from "../src/modules/alerts/legend.js";
test("TP/SL theo giá và % cho hai hướng, độc lập với đòn bẩy", () => {
  for (const side of ["LONG", "SHORT"]) {
    for (const key of ["tp", "sl"]) {
      const direction = (side === "LONG" ? 1 : -1) * (key === "tp" ? 1 : -1);
      for (const percent of [5, 10, 15, 8.25]) {
        const entry = 0.000032;
        const out = target(entry, side, key, percent, false);
        assert.ok(out.valid);
        assert.ok(Math.sign(out.price - entry) === direction);
        const result = target(entry, side, key, out.price, true);
        assert.ok(result.valid && Math.abs(result.pct - percent) < 1e-8);
      }
      for (const invalid of ["", 0, 100, 100 - direction, -10])
        assert.equal(target(100, side, key, invalid, true).valid, false);
    }
    for (const protection of ["Limit", "Market"]) {
      const draft = plan(side, 100, {
        ...defaults,
        tpType: protection,
        slType: protection === "Market" ? "Limit" : "Market",
        leverage: 50,
      });
      assert.equal(draft.tpType, protection);
      assert.notEqual(draft.slType, protection);
      assert.equal(draft.notional, 500);
    }
  }
});
test("Trade và Basis cùng hiển thị OHLC, màu nến, thay đổi so với giá đóng trước", () => {
  const bars = [
    { time: 1, open: 101, high: 102, low: 100, close: 100 },
    { time: 2, open: 106, high: 107, low: 102, close: 105 },
  ];
  const info = { style: {} };
  paintLegend(info, bars, null, precision(bars));
  assert.match(
    info.textContent,
    /O 106.00.*H 107.00.*L 102.00.*C 105.00.*\+5.00%/,
  );
  assert.equal(info.style.color, "#fb647c");
  paintLegend(info, bars, 1, precision(bars));
  assert.match(info.textContent, /C 100.00.*—/);
});
