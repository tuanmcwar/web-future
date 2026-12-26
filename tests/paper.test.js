import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@libsql/client";
import { cloudStore } from "../src/database/turso.js";
import { identity } from "../src/modules/account/identity.js";
import { notifications } from "../src/modules/notifications/notifications.js";
import { paperBook, advance } from "../src/modules/trade/paper.js";
import { defaults } from "../src/modules/trade/model.js";

const input = {
  id: "abcd1234efgh5678",
  action: "place",
  symbol: "BTCUSDT",
  side: "LONG",
  type: "Limit",
  entry: 100,
  margin: 10,
  leverage: 20,
  tpPct: 5,
  slPct: 10,
  tpType: "Limit",
  slType: "Market",
};
const valid = () => true;
test("Server DEMO · Turso restart, Mark vs Last, khớp Limit, hàng đợi Telegram", async (t) => {
  const c = createClient({ url: "file::memory:" });
  t.after(() => c.close());
  const messages = [];
  let now = 0,
    q = { last: 101, mark: 99 };
  async function boot() {
    const s = await cloudStore(c);
    const notify = notifications(
      s.db,
      () => {},
      async (_, req) => {
        messages.push(req.body.get("text"));
        return Response.json({ ok: true });
      },
    );
    const auth = identity(s);
    const book = paperBook(
      s,
      auth.options,
      notify,
      async () => new Map([[input.symbol, q]]),
      () => now,
    );
    return { s, notify, auth, book };
  }
  let { s, notify, auth, book } = await boot();
  auth.options.update({
    tradeDefaults: { ...defaults, telegram: true, marginMode: "ISOLATED" },
  });
  notify.configure({
    ...notify.view(),
    enabled: true,
    token: "123:" + "a".repeat(23),
    channel: "-1000",
  });
  const pending = await book.act(input, valid);
  assert.equal(pending.status, 1);
  assert.equal(pending.marginMode, "ISOLATED");
  await book.act(input, valid);
  assert.equal(book.state().rows.length, 1);
  assert.equal(notify.view().pending, 0);
  await s.flush();
  ({ s, notify, auth, book } = await boot());
  q = { last: 99, mark: 101 };
  await book.tick();
  assert.equal(book.state().rows[0].status, 0);
  await notify.tick();
  assert.match(messages[0], /DEMO · .*KHỚP LỆNH/);
  now += 5000;
  q = { last: 106, mark: 104 };
  await book.tick();
  assert.equal(book.state().rows[0].tpTriggeredAt, undefined);
  now += 5000;
  q = { last: 103, mark: 106 };
  await book.tick();
  assert.equal(book.state().rows[0].tpTriggeredAt, now);
  assert.equal(notify.view().pending, 0);
  await s.flush();
  ({ s, notify, auth, book } = await boot());
  q = { last: 107, mark: 104 };
  await book.tick();
  await book.tick();
  const result = book.state().rows[0];
  assert.equal(result.exit, 105);
  assert.equal(result.pnl, 10);
  assert.equal(notify.view().pending, 1);
  await notify.tick();
  assert.match(messages[1], /DEMO · .*TAKE PROFIT/);
  await s.flush();
  assert.equal((await boot()).book.state().rows[0].status, 2);
});
test("DEMO · SHORT, chỉnh giá, SL Market, từ chối lệnh cũ, hủy, đóng thủ công", async (t) => {
  const c = createClient({ url: "file::memory:" });
  t.after(() => c.close());
  const s = await cloudStore(c);
  const notify = notifications(s.db, () => {});
  const { options } = identity(s);
  options.update({
    tradeDefaults: { ...defaults, telegram: true, maxTrades: 1 },
  });
  notify.configure({
    ...notify.view(),
    enabled: true,
    token: "123:" + "a".repeat(23),
    channel: "-1000",
  });
  let now = 0,
    q = { last: 100, mark: 99 };
  const b = paperBook(
    s,
    options,
    notify,
    async () => new Map([[input.symbol, q]]),
    () => now,
  );
  await assert.rejects(b.act(input, () => false));
  await assert.rejects(b.act({ ...input, margin: 110 }, valid));
  const row = await b.act({ ...input, side: "SHORT", type: "Market" }, valid);
  assert.equal(row.entry, 100);
  await assert.rejects(b.act({ ...input, id: input.id + "2" }, valid));
  const edit = {
    action: "edit",
    id: row.id,
    version: row.version,
    tp: 93,
    sl: 104,
    tpType: "Limit",
    slType: "Market",
  };
  await assert.rejects(b.act({ ...edit, sl: 93 }, valid));
  await b.act(edit, valid);
  await assert.rejects(b.act(edit, valid));
  q = { mark: 105, last: 103 };
  now += 5000;
  await b.tick();
  const closed = b.state().rows[0];
  assert.equal(closed.exit, 103);
  assert.equal(closed.reason, "sl");
  assert.equal(closed.pnl, -6);
  assert.equal(notify.view().pending, 2);
  assert.match(
    s.db.prepare("SELECT body FROM notify_queue ORDER BY id DESC LIMIT 1").get()
      .body,
    /STOP LOSS/,
  );
  const waiting = await b.act({ ...input, id: input.id + "2" }, valid);
  assert.equal(
    (await b.act({ ...waiting, action: "cancel" }, valid)).status,
    3,
  );
  const opened = await b.act(
    { ...input, type: "Market", id: input.id + "3" },
    valid,
  );
  assert.equal(
    (await b.act({ ...opened, action: "close" }, valid)).reason,
    "manual",
  );
  assert.equal(notify.view().pending, 3);
});
test("DEMO · SHORT SL Limit chờ hồi giá, TP Market theo Last", () => {
  const p = {
    status: 0,
    side: "SHORT",
    entry: 100,
    tp: 95,
    sl: 110,
    qty: 2,
    slType: "Limit",
    tpType: "Market",
  };
  const sl = advance(p, { last: 111, mark: 110 }, 1);
  assert.equal(sl.slTriggeredAt, 1);
  assert.equal(sl.status, 0);
  assert.equal(advance(sl, { last: 109, mark: 109 }, 2).exit, 110);
  assert.equal(advance(p, { last: 96, mark: 94 }, 3).exit, 96);
});

test("TP Limit chưa khớp không ngăn SL Market khi đảo chiều", () => {
  const p = {
    status: 0,
    side: "LONG",
    entry: 100,
    tp: 105,
    sl: 90,
    qty: 2,
    slType: "Market",
    tpType: "Limit",
  };
  const waiting = advance(p, { last: 104, mark: 105 }, 100);
  assert.equal(waiting.tpTriggeredAt, 100);
  const result = advance(waiting, { last: 89, mark: 90 }, 200);
  assert.equal(result.reason, "sl");
  assert.equal(result.pnl, -22);
});
