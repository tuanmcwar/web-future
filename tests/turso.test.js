import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@libsql/client";
import {
  cloudStore,
  migrate,
  databaseType,
  tursoClient,
} from "../src/database/turso.js";
import { notifications } from "../src/modules/notifications/notifications.js";
import { identity } from "../src/modules/account/identity.js";
import { replacePassword } from "../src/modules/account/passwords.js";

function remote(t) {
  const c = createClient({ url: "file::memory:" });
  t.after(() => c.close());
  return c;
}

test("Turso config fails closed and sends a bearer token over HTTPS", async (t) => {
  assert.equal(databaseType({}), "sqlite");
  assert.equal(databaseType({ TURSO_DATABASE_URL: "a" }), "turso");
  assert.throws(() => databaseType({ DATABASE_TYPE: "typo" }));
  assert.throws(() =>
    tursoClient({ TURSO_DATABASE_URL: "libsql://db.turso.io" }),
  );
  assert.throws(() =>
    tursoClient({
      TURSO_DATABASE_URL: "https://db.turso.io/redirect",
      TURSO_AUTH_TOKEN: "x",
    }),
  );
  const requests = [];
  t.mock.method(globalThis, "fetch", async (r) => {
    requests.push(r);
    throw Error("mock");
  });
  const c = tursoClient({
    TURSO_DATABASE_URL: "libsql://db.turso.io",
    TURSO_AUTH_TOKEN: "test",
  });
  await assert.rejects(c.execute("SELECT 1"));
  c.close();
  assert.match(requests[0].url, /^https:\/\/db\.turso\.io\//);
  assert.equal(requests[0].headers.get("authorization"), "Bearer test");
});

test("Turso restart, account, settings, session, alert trigger, cascades, rollover", async (t) => {
  const c = remote(t);
  const s = await cloudStore(c);
  notifications(s.db, () => {});
  const auth = identity(s);
  const req = { socket: { remoteAddress: "127.0.0.1" }, headers: {} };
  const ctx = { local: false, name: "future" };
  const res = {
    setHeader(k, v) {
      req.headers.cookie = v.split(";")[0];
    },
  };
  await auth.handle(req, res, ctx, {
    op: "login",
    username: "admin",
    password: process.env.INITIAL_ADMIN_PASSWORD || "admin",
  });
  await auth.handle(req, res, ctx, { op: "profile", display: "Kiểm tra" });
  s.add("BTCUSDT", 11, 12, Date.now());
  for (let i = 1; i <= 130; i++) s.record("BTCUSDT", i * 900000, { mid: i });
  s.db.exec(`INSERT INTO price_hits VALUES(1,'1h','BTCUSDT','{}');
    INSERT INTO last_search VALUES(1,'{}');
    INSERT INTO basis_settings VALUES('pump','{}');
    INSERT OR REPLACE INTO basis_settings VALUES('pump','{"enabled":true}');
    BEGIN; DELETE FROM coins; ROLLBACK;`);
  await s.flush();
  const x = await cloudStore(c);
  assert.equal(x.history("BTCUSDT", 1).n, 130);
  assert.equal(x.list()[0].x, 11);
  assert.equal(x.db.prepare("SELECT count(*) n FROM notify_queue").get().n, 1);
  assert.equal(
    x.db.prepare("SELECT body FROM basis_settings").get().body,
    '{"enabled":true}',
  );
  assert.equal(
    (await identity(x).handle(req, res, ctx, { op: "status" })).display,
    "Kiểm tra",
  );
  await replacePassword(
    x.db,
    1,
    "new-password-test",
    x.db.prepare("SELECT hash FROM users").get().hash,
  );
  x.remove("BTCUSDT");
  await x.flush();
  const y = await cloudStore(c);
  assert.equal(y.list().length, 0);
  assert.equal(y.history("BTCUSDT", 1).n, 0);
  assert.equal(y.db.prepare("SELECT count(*) n FROM sessions").get().n, 0);
  assert.equal(y.db.prepare("SELECT initial FROM users").get().initial, 0);
});

test("Turso retries failed writes, tolerates lost replies and concurrent changes", async (t) => {
  const c = remote(t),
    s = await cloudStore(c);
  const batch = c.batch.bind(c);
  c.batch = async () => {
    throw Error("offline");
  };
  s.add("BTC", 1, 2, 3);
  await assert.rejects(s.flush());
  assert(!s.healthy());
  c.batch = async (...args) => {
    await batch(...args);
    throw Error("lost reply");
  };
  await s.flush();
  assert(s.healthy());
  c.batch = batch;
  s.move("BTC", 2, 3);
  const first = s.flush();
  s.move("BTC", 5, 6);
  await Promise.all([first, s.flush(), s.flush()]);
  assert.equal((await cloudStore(c)).list()[0].x, 5);
});

test("Turso rejects stale writers", async (t) => {
  const c = remote(t),
    a = await cloudStore(c),
    b = await cloudStore(c);
  a.add("BTC", 1, 2, 3);
  await a.flush();
  b.add("ETH", 1, 2, 3);
  await assert.rejects(b.flush());
  assert.deepEqual(
    (await cloudStore(c)).list().map((x) => x.s),
    ["BTC"],
  );
});

test("SQLite migration verifies rows, rejects reuse and incomplete imports", async (t) => {
  const s = await cloudStore(remote(t)),
    dest = remote(t);
  s.add("ETH", 1, 2, 3);
  for (let i = 0; i < 70; i++) s.record("ETH", i * 900000, { mid: i });
  assert.equal(await migrate(s.db, dest), 74);
  assert.equal((await cloudStore(dest)).history("ETH", 1).n, 70);
  await assert.rejects(migrate(s.db, dest), /trống/);
  await dest.execute("UPDATE future_state SET ready=0");
  await assert.rejects(cloudStore(dest), /đầy đủ/);
});

test("3.2.0 upgrade preserves sessions and syncs only account options", async (t) => {
  const c = remote(t),
    old = await cloudStore(c);
  old.add("ETHUSDT", 1, 2, Date.now());
  old.db
    .prepare("INSERT INTO sessions VALUES(?,?,?,?,?,?,?,?)")
    .run(
      "test",
      1,
      "digest",
      "Desktop",
      Date.now(),
      Date.now() + 86400000,
      0,
      0,
    );
  await old.flush();
  await c.execute("DROP TABLE user_preferences");
  const next = await cloudStore(c);
  const { options } = identity(next);
  options.update({ wallTop: 10, depthFrame: "4h" });
  options.update({ wallTop: 5 }, true);
  assert.throws(() => options.update({ rail: "mini" }));
  assert.throws(() => options.update({ wallTop: 5, depthFrame: "7h" }));
  assert.throws(() => options.update({ search: { rules: [] } }));
  await next.flush();
  const reloaded = await cloudStore(c);
  assert.deepEqual(identity(reloaded).options.read(), {
    version: 1,
    values: { wallTop: 10, depthFrame: "4h" },
  });
  assert.equal(reloaded.list()[0].s, "ETHUSDT");
  assert.equal(reloaded.db.prepare("SELECT id FROM sessions").get().id, "test");
});

test("legacy SQLite import without user_preferences", async (t) => {
  const s = await cloudStore(remote(t)),
    dest = remote(t);
  s.db.exec("DROP TABLE user_preferences");
  assert.equal(await migrate(s.db, dest), 2);
  assert.equal(identity(await cloudStore(dest)).options.read().version, 0);
});

test("Nâng cấp Turso 3.3.0, lưu nguồn coin và xóa tag khi không còn theo dõi", async (t) => {
  const c = remote(t),
    old = await cloudStore(c);
  old.add("OLD", 1, 1, 123);
  await old.flush();
  await c.execute("DROP TABLE coin_tags");
  const s = await cloudStore(c);
  assert.deepEqual(s.cards()[0].tags, []);
  s.add("ABC", 1, 1, 123, "BASIS");
  s.tag("ABC", "PUMP 4H", 124);
  s.move("ABC", 4, 8);
  await s.flush();
  const next = await cloudStore(c);
  assert.deepEqual(next.cards().find((x) => x.s === "ABC").tags, [
    "BASIS",
    "PUMP 4H",
  ]);
  next.remove("ABC");
  await next.flush();
  assert.equal((await c.execute("SELECT * FROM coin_tags")).rows.length, 0);
});
