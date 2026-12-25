import { pathToFileURL } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { storage } from "../src/database/storage.js";
import { ownerStore } from "../src/database/owner.js";
import { identity } from "../src/modules/account/identity.js";
import { access } from "../src/modules/account/access.js";
import { replacePassword } from "../src/modules/account/passwords.js";
import { marketPool } from "../src/server/market-pool.js";

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "future-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const open = (id = 1) => {
    const st = ownerStore(dir, id);
    t.after(() => {
      if (st.db.isOpen) st.db.close();
    });
    return st;
  };
  return { dir, open };
}
const client = () => ({
  socket: { remoteAddress: "127.0.0.1", localPort: 3000 },
  headers: { host: "localhost:3000", origin: "http://localhost:3000" },
});
function call(auth, req, op, input = {}) {
  return auth.handle(
    req,
    {
      setHeader(k, v) {
        req.headers.cookie = v.split(";")[0];
        req.cookie = v;
      },
    },
    access(req),
    { op, ...input },
  );
}
const login = { username: "admin", password: "admin", remember: true };
test("1.14 → B+ giữ dữ liệu file cũ, phân tách chủ sở hữu và khởi động lại", async (t) => {
  const { dir, open } = fixture(t);
  const old = storage(join(dir, "depth.sqlite"));
  old.add("BTCUSDT", 14, 27, Date.now());
  old.record("BTCUSDT", Date.now(), { mid: 42 });
  old.db.exec(
    "CREATE TABLE notify_config(id INTEGER PRIMARY KEY,body TEXT);INSERT INTO notify_config VALUES(1,'saved')",
  );
  old.db.close();
  const a = open(),
    b = open(2);
  const auth = identity(a),
    r = client();
  assert.equal(a.list()[0].x, 14);
  assert.equal(a.history("BTCUSDT", 1).rows[0].mid, 42);
  assert.equal(
    a.db.prepare("SELECT body FROM notify_config").get().body,
    "saved",
  );
  assert.deepEqual(b.list(), []);
  assert.equal((await call(auth, r, "login", login)).id, 1);
  assert.match(r.cookie, /Max-Age=2592000/);
  assert(
    !a.db
      .prepare("SELECT secret FROM sessions")
      .get()
      .secret.includes(r.headers.cookie.split("=")[1]),
  );
  a.db.close();
  const reopened = open();
  assert((await call(identity(reopened), r, "status")).signedIn);
  assert.equal(reopened.list().length, 1);
});
test("Đăng nhập, thời hạn, thu hồi theo thiết bị, đổi mật khẩu, reset và chặn phiên hết hạn", async (t) => {
  const { open } = fixture(t),
    s = open(),
    auth = identity(s),
    a = client(),
    b = client();
  assert.equal((await call(auth, a, "status")).signedIn, false);
  await assert.rejects(call(auth, a, "login", { ...login, password: "no" }));
  await call(auth, a, "login", login);
  await call(auth, a, "settings", { requireLocal: true, days: 90 });
  const second = await call(auth, b, "login", login);
  assert.match(b.cookie, /Max-Age=7776000/);
  assert.equal(second.sessions.length, 2);
  await call(auth, a, "revoke", {
    id: second.sessions.find((s) => s.current).id,
  });
  assert(!(await call(auth, b, "status")).signedIn);
  await call(auth, b, "login", login);
  const password = "new test password 2";
  await call(auth, a, "password", { current: "admin", password });
  assert(!(await call(auth, b, "status")).signedIn);
  await assert.rejects(call(auth, a, "login", login));
  await call(auth, b, "login", { ...login, password });
  const hash = s.db.prepare("SELECT hash FROM users").get().hash;
  await replacePassword(s.db, 1, "replacement password 2", hash);
  assert(!(await call(auth, b, "status")).signedIn);
  await call(auth, b, "login", {
    ...login,
    password: "replacement password 2",
  });
  s.db.exec("UPDATE sessions SET expires=0");
  assert(!(await call(auth, b, "status")).signedIn);
});
test("Chỉ cho phép tự đăng nhập nội bộ, đăng xuất không tự vào lại", async (t) => {
  const { open } = fixture(t),
    a = client(),
    b = client(),
    auth = identity(open());
  await call(auth, a, "login", login);
  await call(auth, a, "settings", {
    requireLocal: false,
    current: "admin",
    days: 7,
  });
  assert((await call(auth, b, "status")).automatic);
  await call(auth, b, "logout");
  assert(!(await call(auth, b, "status")).signedIn);
  const c = client();
  assert((await call(auth, c, "status")).automatic);
  await call(auth, a, "settings", {
    requireLocal: true,
    current: "admin",
    days: 7,
  });
  assert(!(await call(auth, c, "status")).signedIn);
  const r = client();
  r.headers["x-forwarded-for"] = "203.0.113.9";
  assert(!access(r));
  const x = client();
  x.headers.origin = "https://other.invalid";
  assert(!access(x));
  const z = client();
  z.socket.remoteAddress = "192.168.1.7";
  assert(!access(z));
  assert(
    (
      await auth.handle(
        z,
        { setHeader() {} },
        { local: false, name: "remote" },
        { ...login, op: "login" },
      )
    ).signedIn,
  );
});
test("Sổ lệnh dùng chung một nguồn đến khi không còn người theo dõi", () => {
  let starts = 0,
    stops = 0,
    send;
  const pool = marketPool((s, cb) => {
    starts++;
    send = cb;
    return () => stops++;
  });
  const a = [],
    b = [];
  const offA = pool.watch("BTC", (x) => a.push(x)),
    offB = pool.watch("BTC", (x) => b.push(x));
  send(1);
  offA();
  send(2);
  offB();
  assert.equal(starts, 1);
  assert.equal(stops, 1);
  assert.deepEqual(a, [1]);
  assert.deepEqual(b, [1, 2]);
});
test("HTTP bảo vệ API, SSE và thao tác ghi, máy chủ vẫn hoạt động khi đăng xuất", async (t) => {
  const { dir } = fixture(t);
  const { spawn } = await import("node:child_process");
  const { once } = await import("node:events");
  const { writeFileSync } = await import("node:fs");
  const mock = join(dir, "mock.mjs");
  writeFileSync(mock, `global.fetch=async()=>Response.json({symbols:[]})`);
  const child = spawn(
    process.execPath,
    ["--import", pathToFileURL(mock).href, "server.js"],
    {
      env: {
        ...process.env,
        DATABASE_TYPE: "sqlite",
        TURSO_AUTH_TOKEN: "",
        TURSO_DATABASE_URL: "",
        INITIAL_ADMIN_PASSWORD: "",
        DATA_DIR: dir,
        HOST: "127.0.0.1",
        PORT: "0",
        PUBLIC_ORIGIN: "",
      },
    },
  );
  t.after(async () => {
    if (child.exitCode === null) {
      child.kill();
      await once(child, "exit");
    }
  });
  const [out] = await once(child.stdout, "data", {
    signal: AbortSignal.timeout(15000),
  });
  const url = String(out).match(/http:\/\/127.0.0.1:\d+/)[0];
  const headers = { "X-Dashboard": "1", Origin: url };
  const post = (path, body) =>
    fetch(url + path, { method: "POST", headers, body: JSON.stringify(body) });
  for (const path of [
    "/events",
    "/history?s=BTC",
    "/alerts",
    "/search",
    "/basis",
    "/analytics",
    "/depth-alerts",
  ])
    assert.equal((await fetch(url + path)).status, 401);
  assert.equal((await post("/action", { op: "noticeView" })).status, 401);
  const response = await post("/auth", { op: "login", ...login });
  assert((await response.json()).signedIn);
  headers.Cookie = response.headers.get("set-cookie").split(";")[0];
  assert.equal((await post("/action", { op: "noticeView" })).status, 200);
  const stream = await fetch(url + "/events", {
    headers,
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(stream.status, 200);
  await post("/auth", { op: "logout" });
  assert.match(await stream.text(), /event: expired/);
  assert.equal((await fetch(url + "/alerts", { headers })).status, 401);
  assert.equal((await fetch(url + "/health")).status, 200);
});
