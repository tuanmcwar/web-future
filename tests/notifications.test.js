import test from "node:test";
import assert from "node:assert/strict";
import { storage } from "../src/database/storage.js";
import { basis } from "../src/modules/basis/basis.js";
import { depthAlerts } from "../src/modules/alerts/depth-alerts.js";
import { priceAlerts } from "../src/modules/alerts/price-alerts.js";
import { notifications } from "../src/modules/notifications/notifications.js";

const opts = {
  enabled: true,
  web: true,
  channel: "-100123456789",
  token: "123456:abcdefghijklmnopqrstuvw",
  candles: 30,
};
function setup(t) {
  const store = storage(":memory:"),
    db = store.db;
  priceAlerts(db);
  basis(store);
  depthAlerts(store);
  t.after(() => db.close());
  let calls = [],
    events = [];
  const service = notifications(
    db,
    (x) => events.push(x),
    async (url, { body }) => {
      calls.push({ url, body });
      return Response.json({ ok: true });
    },
  );
  service.configure(opts);
  assert(!JSON.stringify(service.view()).includes(opts.token));
  return { db, calls, events, service };
}
for (const kind of ["price", "buy", "sell", "recovery", "pump"])
  test("Telegram & toast · " + kind, async (t) => {
    const { db, calls, events, service } = setup(t);
    const s = "BARDUSDT",
      time = 1800000000000;
    const body = JSON.stringify({
      s,
      t: time,
      kind,
      side: kind,
      buy: 54.23,
      sell: 45.77,
      dv: 8.46,
      vol: 12500000,
      change: 15.63,
      b: -1.8,
      before: -3,
      imb: 80,
      delta: 1.2,
      rule: { trigger: -2 },
    });
    const chart = JSON.stringify(
      Array.from({ length: 50 }, (_, j) => ({
        t: time - (49 - j) * 900000,
        f: 99 + Math.sin(j),
        i: 100,
        b: -1 + Math.sin(j),
      })),
    );
    function insert() {
      if (kind === "price")
        db.prepare("INSERT OR IGNORE INTO price_hits VALUES(?,?,?,?)").run(
          time,
          "1h",
          s,
          body,
        );
      else if (["buy", "sell"].includes(kind))
        db.prepare("INSERT OR IGNORE INTO depth_hits VALUES(?,?,?)").run(
          time,
          s,
          body,
        );
      else
        db.prepare("INSERT OR IGNORE INTO basis_hits VALUES(?,?,?,?,?)").run(
          kind,
          time,
          s,
          body,
          chart,
        );
    }
    insert();
    insert();
    await service.tick();
    assert.equal(calls.length, 1);
    assert.equal(events[0].notices[0].kind, kind);
    const form = calls[0].body;
    assert.equal(form.get("chat_id"), opts.channel);
    assert.deepEqual(
      JSON.parse(form.get("reply_markup")).inline_keyboard[0].map(
        (b) => b.copy_text.text,
      ),
      [s, s + ".P"],
    );
    if (kind === "recovery") {
      assert.equal(
        form.get("caption"),
        "🟢 <b>BARDUSDT | BASIS RECOVERY 15M</b>",
      );
      assert.equal(form.get("photo").type, "image/png");
      assert(form.get("photo").size > 5000);
      assert(calls[0].url.endsWith("/sendPhoto"));
    } else {
      assert(form.get("text").includes(s));
      assert(calls[0].url.endsWith("/sendMessage"));
    }
    assert.equal(service.view().pending, 0);
  });
test("10 symbols in one web group, ten durable Telegram jobs, rollback ignored", async (t) => {
  const { db, events, service } = setup(t);
  const add = db.prepare("INSERT INTO price_hits VALUES(1,'1h',?,'{}')");
  db.exec("BEGIN");
  add.run("ROLLBACK");
  db.exec("ROLLBACK");
  for (let j = 0; j < 10; j++) add.run("C" + j);
  assert.equal(service.view().pending, 10);
  service.configure({ ...opts, enabled: false });
  await service.tick();
  assert.equal(events[0].notices.length, 1);
  assert.equal(events[0].notices[0].symbols.split(",").length, 10);
  const after = notifications(
    db,
    () => assert.fail("replay"),
    async () =>
      Response.json({
        ok: false,
        error_code: 429,
        parameters: { retry_after: 2 },
      }),
  );
  after.configure({ ...opts, token: "" });
  await after.tick();
  assert.equal(after.view().pending, 10);
  assert.match(after.view().error, /429/);
});
test("Kênh độc lập, lọc trước khi gửi và giữ lịch sử", async (t) => {
  const { db, service, calls, events } = setup(t);
  const old = service.view();
  assert.equal(old.tgTypes.length, 6);
  assert.equal(old.webTypes.length, 6);
  service.configure({ scope: "tg", ...opts, tgTypes: ["price"] });
  service.configure({
    scope: "web",
    web: true,
    webTypes: ["sell"],
    display: { ...old.display, group: false, duration: 0, opacity: 80 },
  });
  assert.deepEqual(service.view().tgTypes, ["price"]);
  db.exec(`INSERT INTO depth_hits VALUES(1,'A','{"side":"sell"}'),(1,'B','{"side":"buy"}');
 INSERT INTO price_hits VALUES(1,'1h','C','{"vol":10,"change":3,"buy":50,"sell":50,"dv":0}')`);
  await service.tick();
  assert.equal(calls.length, 1);
  assert.match(calls[0].body.get("text"), /C \| PRICE/);
  assert.deepEqual(
    events[0].notices.map((i) => i.kind),
    ["sell"],
  );
  assert.equal(events[0].display.opacity, 80);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM depth_hits").get().n, 2);
  assert.throws(() => service.configure({ ...opts, webTypes: ["wrong"] }));
  assert.throws(() =>
    service.configure({ ...opts, display: { ...old.display, opacity: 1 } }),
  );
  await service.test();
  assert.equal(
    calls[1].body.get("text"),
    "✅ Future · Kết nối Telegram thành công",
  );
});
test("Nâng cấp từ 1.13 giữ token và trạng thái, mặc định chọn hết", (t) => {
  const { db } = setup(t);
  db.prepare("UPDATE notify_config SET body=?").run(
    JSON.stringify({ ...opts, web: false, candles: 50 }),
  );
  const state = notifications(db, () => {}).view();
  assert.equal(state.hasToken, true);
  assert.equal(state.channel, opts.channel);
  assert.equal(state.candles, 50);
  assert.equal(state.web, false);
  assert.equal(state.enabled, true);
  assert.equal(state.tgTypes.length, 6);
  assert.equal(state.webTypes.length, 6);
});
