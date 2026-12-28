import test from "node:test";
import assert from "node:assert/strict";
import { storage } from "../src/database/storage.js";
import { depthAlerts } from "../src/modules/alerts/depth-alerts.js";
import { notifications } from "../src/modules/notifications/notifications.js";
import { schema } from "../src/database/schema.js";
import { INTERVAL as T } from "../src/shared/market.js";
import { DepthAverage, saveDepth } from "../src/modules/orderbook/average.js";
import { arrange } from "../src/modules/orderbook/layout.js";
import { cloudStore } from "../src/database/turso.js";
import { createClient } from "@libsql/client";
const s = "AIOTUSDT";
function init(t) {
  const store = storage(":memory:");
  t.after(() => store.db.close());
  store.add(s, 0, 0, 0, "BASIS");
  return { store, d: depthAlerts(store, true) };
}
function record(store, i, buy, avg, count = 900, sym = s) {
  store.record(sym, i * T, {
    buy: { total: buy, range: 5 },
    sell: { total: 100, range: 5 },
    average: { buy: avg, sell: 100, count, end: i * T },
  });
}
test("BASIS · Average ưu tiên, Snapshot dự phòng, mỗi kỳ một lần, không ghép chéo", (t) => {
  const { store, d } = init(t);
  assert.deepEqual(d.view().rule, {
    mode: "both",
    direction: "both",
    enabled: true,
    depth: 5,
    threshold: 50,
    reversal: true,
  });
  store.tag(s, "PUMP 4H", 100);
  record(store, 0, 99, 92);
  record(store, 1, 101, 105);
  assert.equal(d.evaluate(s, T), true);
  assert.equal(d.evaluate(s, T), false);
  assert.equal(d.view(0, T).rows[0].buy, 105);
  record(store, 2, 98, 90, 899);
  assert(d.evaluate(s, 2 * T));
  assert.equal(d.view(0, 2 * T).rows[0].snapshot, true);
  record(store, 3, 97, 103);
  assert(!d.evaluate(s, 3 * T));
  record(store, 5, 105, 95);
  assert(!d.evaluate(s, 5 * T));
  store.group(s, "BASIS", false, 6 * T);
  record(store, 6, 98, 110);
  assert(!d.evaluate(s, 6 * T));
  assert.equal(store.list()[0].expires, 48 * T);
  d.clean(7 * 86400000 + 2 * T);
  assert.equal(d.view(0, 2 * T).rows.length, 0);
});
test("BASIS · % chỉ xét độ lớn sau đảo chiều, đúng hướng và tắt quét", (t) => {
  const { store, d } = init(t);
  d.configure({ ...d.view().rule, reversal: false, direction: "buy" });
  for (const [i, b] of [95, 150, 20, 151].entries()) {
    record(store, i, b, b);
    assert.equal(d.evaluate(s, i * T), i === 3);
  }
  d.configure({ ...d.view().rule, enabled: false, direction: "both" });
  record(store, 4, 30, 30);
  assert(!d.evaluate(s, 4 * T));
});
test("±10% lưu tổng riêng qua hai kỳ 900 mẫu, không thay số liệu ±5%", (t) => {
  const { store, d } = init(t);
  d.configure({ ...d.view().rule, depth: 10 });
  const a = {
    s,
    expires: T * 5,
    accumulator: new DepthAverage(),
    status: "Live",
  };
  for (let i = 0; i <= 1800; i++) {
    const w = i < 900 ? 150 : 201;
    a.received = i * 1000;
    a.data = {
      mid: 1,
      imb: 10,
      buy: { total: 110, range: 5 },
      sell: { total: 100, range: 5 },
      wide: { buy: { total: w, range: 10 }, sell: { total: 200, range: 10 } },
    };
    if (saveDepth(a, a.received, store)) d.evaluate(s, a.received);
  }
  const [row] = d.view(0, 2 * T).rows;
  assert.equal(row.depth, 10);
  assert.equal(row.snapshot, false);
  assert.equal(row.buy, 201);
  assert.equal(store.latest(s).average, 10);
});
test("Tạm dừng từng coin chặn Web và Telegram, lưu lịch sử, bật lại không phát bù", async (t) => {
  const { store, d } = init(t),
    { db } = store;
  db.exec(schema.price);
  db.exec(schema.basis);
  db.exec(schema.depth);
  const messages = [],
    events = [];
  const n = notifications(
    db,
    (e) => events.push(e),
    async (_, o) => {
      messages.push(o.body.get("text"));
      return Response.json({ ok: true });
    },
  );
  n.configure({
    enabled: true,
    web: true,
    channel: "-100123456789",
    token: "123456:abcdefghijklmnopqrstuvw",
    candles: 30,
  });
  record(store, 0, 99, 90);
  record(store, 1, 110, 101);
  assert(d.evaluate(s, T));
  d.pause(s, true);
  const next = depthAlerts(store, true);
  assert.deepEqual(next.view().paused, [s]);
  record(store, 2, 99, 90);
  assert(next.evaluate(s, 2 * T));
  assert.equal(next.view(0, 2 * T).rows.length, 2);
  await n.tick();
  assert.equal(messages.length + events.length, 0);
  next.pause(s, false);
  record(store, 3, 101, 110);
  assert(next.evaluate(s, 3 * T));
  await n.tick();
  assert.equal(messages.length, 1);
  assert.equal(events[0].notices[0].kind, "ob");
  assert.match(
    messages[0],
    /^<b>AIOTUSDT \| ORDER BOOK BASIS 15M<\/b>\n\n🕒 .* VN\n\nImbalance <b>-11.11% → \+10.00%<\/b>\n\n🟢 BUY <b>110.00 USDT<\/b>\n\n🔴 SELL <b>100.00 USDT<\/b>\n\n📊 Average · Độ sâu ±5%$/,
  );
});
test("Turso lưu trạng thái pause, vị trí kéo, gỡ nhóm không xóa lịch sử", async (t) => {
  const c = createClient({ url: "file::memory:" });
  t.after(() => c.close());
  const store = await cloudStore(c);
  store.add(s, 0, 0, 0, "BASIS");
  const d = depthAlerts(store, true);
  record(store, 0, 99, 90);
  record(store, 1, 101, 110);
  assert(d.evaluate(s, T));
  d.pause(s, true);
  store.move(s, 20, 10);
  await store.flush();
  const restored = await cloudStore(c);
  assert.equal(restored.cards()[0].pinned, 1);
  assert.deepEqual(depthAlerts(restored, true).view(0, T).paused, [s]);
  restored.group(s, "BASIS", false, T);
  restored.group(s, "PUMP", true, T);
  restored.tag(s, "PUMP 4H", T);
  restored.group(s, "PUMP", false, T);
  assert.deepEqual(restored.cards()[0].tags, ["MANUAL"]);
  assert(restored.latest(s));
  await restored.flush();
});
test("Bố cục ba hàng từ giữa, giữ vùng 35/30/35 và nhóm đầu tiên", () => {
  const a = arrange(
    ["BASIS", "BASIS", "BASIS", "BASIS", "PUMP 1H", "PUMP 4H", "MANUAL"].map(
      (tag, i) => ({ tags: i === 0 ? [tag, "PUMP 4H"] : [tag] }),
    ),
  );
  assert.equal(a[0].zone, "BASIS");
  assert(a[1].y < a[0].y && a[2].y > a[0].y);
  assert(a[3].x < a[0].x);
  for (const c of a.slice(0, 4)) assert(c.x + 344 <= -0.15 * c.boardWidth);
  for (const c of a.slice(4, 6)) assert(c.x >= 0.15 * c.boardWidth);
  assert.equal(a[6].x, -172);
});
import { latestHit } from "../src/modules/alerts/latest.js";
import { tradeTags } from "../src/modules/trade/real.js";
test("Báo đầu tiên vẫn vào hàng gửi, không thay mốc khi đang dừng, xóa và hết hạn đặt lại", (t) => {
  const { store, d } = init(t),
    { db } = store;
  db.exec(schema.price);
  db.exec(schema.basis);
  db.exec(schema.depth);
  const service = notifications(db, () => {});
  service.configure({
    enabled: true,
    web: true,
    channel: "1234567",
    token: "123456:abcdefghijklmnopqrstuvw",
    candles: 30,
  });
  record(store, 0, 99, 90);
  record(store, 1, 105, 110);
  record(store, 2, 97, 80);
  assert(d.evaluate(s, T));
  assert.deepEqual(d.view(0, T).paused, [s]);
  const frozen = store.cards()[0].pausedHit;
  assert.equal(frozen.snapshots[1], 5);
  assert.equal(frozen.averages[1], 10);
  assert(d.evaluate(s, 2 * T));
  assert.deepEqual(store.cards()[0].pausedHit, frozen);
  const count = () =>
    db
      .prepare(
        "SELECT COUNT(*) n FROM notify_queue WHERE kind='ob' AND web=1 AND tg=1",
      )
      .get().n;
  assert.equal(count(), 1);
  d.pause(s, false);
  assert.equal(store.cards()[0].pausedHit, null);
  assert(!d.evaluate(s, 2 * T));
  assert.equal(count(), 1);
  record(store, 3, 104, 107);
  assert(d.evaluate(s, 3 * T));
  assert.equal(count(), 2);
  store.remove(s);
  assert.deepEqual(d.view(0, 3 * T).paused, []);
  store.add(s, 0, 0, 3 * T, "BASIS");
  d.pause(s, true, T);
  assert.equal(store.cards()[0].pausedHit.t, T);
  store.expire(60 * T);
  assert.deepEqual(d.view(0, 60 * T).paused, []);
});
test("BASIS và PUMP chọn đúng mã và mốc mới nhất trong từng khung", (t) => {
  const { store } = init(t),
    { db } = store;
  db.exec(schema.price);
  db.exec(schema.basis);
  for (const [i, frame, kind] of [
    [1, "1h", "recovery"],
    [2, "1h", "pump"],
    [3, "4h", "recovery"],
  ]) {
    db.prepare("INSERT INTO price_hits VALUES(?,?,?,?)").run(
      T * i,
      frame,
      s,
      "{}",
    );
    db.prepare("INSERT INTO basis_hits VALUES(?,?,?,?,?)").run(
      kind,
      T * i,
      s,
      "{}",
      "[]",
    );
  }
  assert.equal(latestHit(db, s, "PUMP 1H", 4 * T).t, T * 2);
  assert.equal(latestHit(db, s, "PUMP", 4 * T).frame, "4h");
  assert.equal(latestHit(db, s, "BASIS", 4 * T).t, T * 3);
  assert(!latestHit(db, s, "BASIS", 10 * 86400000));
  assert(!latestHit(db, "OTHERUSDT", "PUMP", 4 * T));
});
test("TRADE chỉ lấy vị thế và phần lệnh mở chưa khớp", () => {
  const list = tradeTags([
    { symbol: s, status: 0, legs: { tp: [{ price: 4 }], sl: [] }, secret: 1 },
    { symbol: s, status: 1, qty: 3, canCancel: true },
    { status: 1, qty: 1, canCancel: false },
    { status: 1, qty: 0, canCancel: true },
    { status: 2 },
  ]);
  assert.equal(list.length, 2);
  assert.deepEqual(list[0].tp, [4]);
  assert(!("secret" in list[0]));
});
