import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@libsql/client";
import { cloudStore } from "../src/database/turso.js";
import { storage } from "../src/database/storage.js";
import { schema } from "../src/database/schema.js";
import { notifications } from "../src/modules/notifications/notifications.js";
import { createInbox } from "../src/modules/notifications/inbox.js";
const now = Date.now(),
  week = 7 * 86400000;
function setup(t, store = storage(":memory:")) {
  const { db } = store;
  t.after(() => db.close());
  db.exec(schema.basis + schema.price + schema.depth);
  const notices = notifications(db, () => {});
  const events = [];
  const inbox = createInbox(db, (e) => events.push(e));
  const view = (args = {}) => inbox.view(new URLSearchParams(args), now);
  const price = (time, s = "BTCUSDT", frame = "1h") =>
    db
      .prepare("INSERT OR IGNORE INTO price_hits VALUES(?,?,?,?)")
      .run(time, frame, s, '{"change":10}');
  const web = (web, webTypes) =>
    notices.configure({
      scope: "web",
      web,
      webTypes,
      display: notices.view().display,
    });
  return { db, notices, inbox, events, view, price, web };
}
test("Web inbox keeps individual enabled signals after grouped toast delivery, skips muted signals and rollbacks", async (t) => {
  const { db, web, price, notices, view } = setup(t);
  web(false, ["price"]);
  price(now - 100);
  web(true, ["ob"]);
  price(now - 90);
  db.prepare("INSERT INTO ob_hits VALUES(?,?,?)").run(
    now,
    "ETHUSDT",
    '{"muted":true}',
  );
  db.prepare("INSERT INTO ob_hits VALUES(?,?,?)").run(
    now,
    "BTCUSDT",
    '{"muted":false}',
  );
  web(true, ["price"]);
  db.exec("BEGIN");
  price(now - 30);
  db.exec("ROLLBACK");
  price(now);
  price(now);
  price(now, "ETHUSDT");
  price(now, "BTCUSDT", "4h");
  await notices.tick();
  assert.equal(view().total, 4);
  assert.equal(view({ kind: "ob" }).total, 1);
  assert.equal(view({ query: "eth" }).total, 1);
  assert.equal(view({ kind: "price", query: "btc" }).total, 2);
  assert.equal(db.prepare("SELECT count(*) n FROM notify_queue").get().n, 0);
});
test("Inbox pagination, precise signal key, unread, bulk read and 7-day expiry", (t) => {
  const { db, price, view, inbox, events } = setup(t);
  for (let i = 0; i < 25; i++) price(now - i);
  price(now - week);
  assert.equal(view().rows.length, 20);
  assert.equal(view({ page: 10 }).rows.length, 5);
  const item = view({ page: 2 }).rows[0];
  inbox.mark({ item, seen: true });
  assert.equal(view({ unread: 1 }).pending, 24);
  assert.equal(view({ page: 2 }).rows[0].seen, true);
  assert.equal(view().rows[0].seen, false);
  inbox.mark({ item, seen: false });
  assert.equal(view().unread, 25);
  inbox.mark({ op: "inboxReadAll" });
  assert.equal(view().unread, 0);
  assert.equal(events.length, 3);
  inbox.clean(now);
  assert.equal(db.prepare("SELECT count(*) n FROM web_inbox").get().n, 25);
  assert.throws(() => inbox.mark({ item, seen: true }, now + week));
});
test("Turso upgrade and restart preserve Web inbox and read status", async (t) => {
  const c = createClient({ url: "file::memory:" });
  t.after(() => c.close());
  const first = await cloudStore(c);
  first.db.close();
  await c.execute("DROP TABLE web_inbox");
  const store = await cloudStore(c);
  const { price, inbox, view } = setup(t, store);
  price(now);
  price(now - 10);
  inbox.mark({ item: view().rows[1], seen: true });
  await store.flush();
  const again = setup(t, await cloudStore(c));
  assert.equal(again.view().total, 2);
  assert.equal(again.view().unread, 1);
  assert.equal(again.view().rows[1].seen, true);
});
