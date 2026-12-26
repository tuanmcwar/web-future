import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@libsql/client";
import { cloudStore } from "../src/database/turso.js";
import { notifications } from "../src/modules/notifications/notifications.js";
import { inspectDemo } from "../src/modules/trade/demo-keys.js";
import { cash, charge, settle, remaining } from "../src/modules/trade/costs.js";
import { themes, palette } from "../src/shared/themes.js";

test("Mọi chủ đề dùng chung các màu dẫn xuất", () => {
  for (const id of Object.keys(themes)) {
    const colors = palette(id);
    assert.equal(colors.accent, themes[id][1]);
    for (const value of Object.values(colors))
      assert.match(value, /^#[0-9a-f]{6}$/i);
    assert.equal(
      new Set([colors.panel, colors.hover, colors.selected, colors.control])
        .size,
      4,
    );
  }
});
test("Funding chỉ tính một lần trong thời gian giữ vị thế", () => {
  const p = { filledAt: 10, qty: 2, side: "SHORT" };
  const history = [10, 20, 30].map((fundingTime) => ({
    fundingTime,
    markPrice: "100",
    fundingRate: "0.01",
  }));
  const result = settle(p, history, 25);
  assert.deepEqual(result, { funding: 2, fundingCursor: 20 });
  assert.deepEqual(settle({ ...p, ...result }, history, 25), result);
  assert.equal(settle({ ...p, side: "LONG" }, history, 25).funding, -2);
  assert.equal(remaining(3915000, 0), "01:05:15");
});
test("Phí hai chiều tách khỏi PnL", () => {
  const p = {
    type: "Market",
    maker: 0.02,
    taker: 0.05,
    entry: 100,
    exit: 110,
    qty: 2,
    reason: "tp",
    tpType: "Limit",
  };
  assert.equal(charge(p), 0.1);
  assert.ok(Math.abs(charge(p, true) - 0.044) < 1e-12);
  assert.equal(cash({ pnl: 20, fees: 0.144, funding: -2 }), 17.856);
});
test("Demo đồng bộ lại một lần sau -1021", async () => {
  let times = 0,
    requests = 0;
  await inspectDemo({ key: "test", secret: "test" }, false, async (url) => {
    if (url.endsWith("/time")) {
      times++;
      return Response.json({ serverTime: Date.now() + 6774 });
    }
    assert.ok(
      Math.abs(
        +new URL(url).searchParams.get("timestamp") - Date.now() - 6774,
      ) < 500,
    );
    return ++requests === 1
      ? Response.json({ code: -1021 }, { status: 400 })
      : Response.json({ positions: [], assets: [] });
  });
  assert.equal(times, 2);
  assert.equal(requests, 2);
});
test("Bot Trading độc lập và không trả token", async (t) => {
  const c = createClient({ url: "file::memory:" });
  t.after(() => c.close());
  const s = await cloudStore(c);
  let sent;
  const n = notifications(
    s.db,
    () => {},
    async (url, { body }) => {
      sent = [url, body.get("chat_id")];
      return Response.json({ ok: true });
    },
    { TRADING_MASTER_KEY: "ab".repeat(32) },
  );
  const token = "123:" + "z".repeat(25);
  const state = await n.bot({ op: "tradeBotSave", token, channel: "-123" });
  assert.ok(!JSON.stringify(state).includes(token));
  assert.ok(
    !s.db
      .prepare("SELECT body FROM notify_config WHERE id=2")
      .get()
      .body.includes(token),
  );
  n.trade("order", "BTCUSDT", 0, { text: "demo" });
  await n.tick();
  assert.deepEqual(sent, [
    "https://api.telegram.org/bot" + token + "/sendMessage",
    "-123",
  ]);
});
