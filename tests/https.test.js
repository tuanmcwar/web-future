import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { defaults } from "../src/modules/search/filter.js";

test("HTTPS admin notices, token masking, remembered login and shared options", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "future-web-"));
  const mock = join(dir, "offline.mjs");
  writeFileSync(
    mock,
    `global.fetch=async url=>Response.json(String(url).startsWith("https://api.telegram.org/")?{ok:true}:{symbols:[]});`,
  );
  const child = spawn(
    process.execPath,
    ["--import", pathToFileURL(mock).href, "server.js"],
    {
      env: {
        ...process.env,
        HOST: "127.0.0.1",
        PORT: "0",
        DATA_DIR: dir,
        DATABASE_TYPE: "sqlite",
        INITIAL_ADMIN_PASSWORD: "",
        PUBLIC_ORIGIN: "https://127.0.0.1",
      },
    },
  );
  t.after(async () => {
    if (child.exitCode === null) {
      child.kill();
      await once(child, "exit");
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const [log] = await once(child.stdout, "data", {
    signal: AbortSignal.timeout(15000),
  });
  const url = String(log).match(/http:\/\/127.0.0.1:\d+/)[0];
  // Simulate Railway's TLS-terminating proxy while connecting to a random local port.
  const { request } = await import("node:http");
  function post(path, body, cookie = "", origin = "https://127.0.0.1") {
    return new Promise((resolve, reject) => {
      const req = request(
        url + path,
        {
          method: "POST",
          headers: {
            Host: "127.0.0.1",
            Origin: origin,
            "X-Forwarded-Proto": "https",
            "X-Dashboard": "1",
            Cookie: cookie,
          },
        },
        (res) => {
          let str = "";
          res.on("data", (c) => (str += c));
          res.on("end", () =>
            resolve({
              code: res.statusCode,
              body: JSON.parse(str),
              cookie: res.headers["set-cookie"]?.[0],
            }),
          );
        },
      );
      req.on("error", reject);
      req.end(JSON.stringify(body));
    });
  }
  for (const op of ["noticeView", "noticeSave", "noticeTest", "saveOptions"])
    assert.equal((await post("/action", { op })).code, 401);
  const login = {
    op: "login",
    username: "admin",
    password: "admin",
    remember: true,
  };
  const first = await post("/auth", login);
  assert.match(first.cookie, /Secure/);
  assert.match(first.cookie, /Max-Age=2592000/);
  const a = first.cookie.split(";")[0];
  const action = (body) => post("/action", body, a);
  assert.equal(
    (await post("/action", { op: "noticeView" }, a, "https://invalid.test"))
      .code,
    403,
  );
  const token = "123:" + "x".repeat(32);
  const result = await action({
    op: "noticeSave",
    rule: {
      scope: "tg",
      token,
      channel: "-10001",
      candles: 30,
      enabled: false,
    },
  });
  assert.equal(result.code, 200);
  assert.equal(result.body.hasToken, true);
  assert.ok(!JSON.stringify(result).includes(token));
  assert.equal((await action({ op: "noticeTest" })).code, 200);
  const view = await action({ op: "noticeView" });
  assert.equal(view.body.channel, "-10001");
  assert.equal(view.body.token, undefined);
  const web = await action({
    op: "noticeSave",
    rule: { scope: "web", web: false },
  });
  assert.equal(web.body.web, false);
  assert.equal(web.body.hasToken, true);
  const search = defaults();
  search.mode = "OR";
  search.rules[0].value = "68.5";
  const patch = { search, wallTop: 10, depthFrame: "1h" };
  assert.equal((await action({ op: "saveOptions", patch })).code, 200);
  for (const days of [7, 90]) {
    await post("/auth", { op: "settings", days, requireLocal: true }, a);
    const b = await post("/auth", login);
    assert.match(b.cookie, new RegExp("Max-Age=" + days * 86400));
    assert.deepEqual(b.body.options.values, patch);
  }
  assert.equal((await post("/auth", { op: "status" }, a)).body.signedIn, true);
  assert.equal(
    (
      await post(
        "/auth",
        { op: "settings", requireLocal: false, current: "admin", days: 7 },
        a,
      )
    ).code,
    400,
  );
  assert.equal((await post("/auth", { op: "status" })).body.signedIn, false);
});
