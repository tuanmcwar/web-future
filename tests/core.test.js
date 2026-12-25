import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Book } from "../src/modules/orderbook/book.js";
import { storage } from "../src/database/storage.js";
import { symbolOf, TTL, INTERVAL } from "../src/shared/market.js";

const snap = {
  lastUpdateId: 10,
  bids: [
    [99, 2],
    [95, 1],
    [94, 100],
  ],
  asks: [
    [101, 1],
    [105, 1],
    [106, 100],
  ],
};
test("Chuẩn hóa mã", () => {
  for (const s of ["bmt", "BMT", "bmtusdt", "BMTUSDT.P"])
    assert.equal(symbolOf(s), "BMTUSDT");
  assert.throws(() => symbolOf("a/b"));
});
test("Giá giữa, tính cả biên ±5%, bỏ mức ngoài biên", () => {
  const d = new Book(snap).read();
  assert.equal(d.mid, 100);
  assert.equal(d.buy.total, 293);
  assert.equal(d.sell.total, 206);
  assert.ok(Math.abs(d.imb - 8700 / 206) < 1e-9);
});
test("Top 5 theo USDT trước khi sắp theo giá", () => {
  const d = new Book({
    ...snap,
    bids: [99, 98, 97, 96, 95.5, 95].map((p) => [p, p === 95 ? 3 : 1]),
  }).read();
  assert.deepEqual(
    d.buy.walls.slice(0, 5).map((w) => w.p),
    [95, 99, 98, 97, 96],
  );
});
test("Thiếu độ sâu vẫn trả số liệu", () => {
  const d = new Book({ ...snap, bids: [[99, 2]] }).read();
  assert.equal(d.buy.range, 1);
  assert.equal(d.buy.total, 198);
});
test("Bỏ gói cũ, cập nhật tuyệt đối, xóa mức 0 và phát hiện mất gói", () => {
  const b = new Book(snap);
  b.update({ u: 9 });
  assert.throws(() => b.update({ U: 11, u: 12 }));
  b.update({
    U: 9,
    u: 11,
    b: [
      [99, 4],
      [95, 0],
    ],
    a: [],
  });
  assert.equal(b.read().buy.total, 396);
  assert.throws(() => b.update({ pu: 10, u: 12 }));
});
test("Mốc 15 phút, không trùng, 10 bản ghi mỗi trang, mới nhất trước", () => {
  const st = storage(":memory:");
  st.add("A", 0, 0, 1);
  for (let i = 0; i < 12; i++) st.record("A", i * INTERVAL + 1, {});
  assert.equal(st.record("A", 11 * INTERVAL + 45, {}), 0);
  assert.equal(st.history("A", 1).rows.length, 10);
  assert.equal(st.history("A", 2).rows.length, 2);
  assert.equal(st.history("A", 1).rows[0].t, 11 * INTERVAL + 1);
  st.remove("A");
  assert.equal(st.history("A", 1).n, 0);
  st.db.close();
});
test("Tồn tại sau restart, gia hạn và xóa đúng hạn từng coin", () => {
  const dir = mkdtempSync(join(tmpdir(), "depth-")),
    file = join(dir, "x.sqlite");
  let st = storage(file);
  for (let s of ["A", "B"]) {
    st.add(s, 1, 1, 0);
    st.record(s, 0, {});
  }
  st.move("A", 8, 9);
  st.renew("A", 60000);
  st.db.close();
  st = storage(file);
  assert.equal(st.list()[0].x, 8);
  assert.equal(st.expire(TTL - 1), 0);
  assert.equal(st.expire(TTL), 1);
  assert.equal(st.history("A", 1).n, 1);
  assert.equal(st.history("B", 1).n, 0);
  assert.equal(st.expire(TTL + 60000), 1);
  assert.equal(st.history("A", 1).n, 0);
  st.db.close();
  rmSync(dir, { recursive: true });
});
test("±10% gồm cả vùng 5%, tính cả biên, loại ngoài biên", () => {
  const d = new Book({
    ...snap,
    bids: [...snap.bids, [90, 10], [89, 999]],
    asks: [...snap.asks, [110, 10], [111, 999]],
  }).read();
  assert.equal(d.buy.total, 293);
  assert.deepEqual(
    d.wide.buy.walls.map((w) => w.p),
    [94, 90, 99, 95],
  );
  assert.deepEqual(
    d.wide.sell.walls.map((w) => w.p),
    [106, 110, 105, 101],
  );
  assert.equal(d.wide.sell.range, 10);
});
test("Top 10 mỗi bên và độ phủ riêng, lịch sử chỉ lưu ±5%", () => {
  const levels = (dir) =>
    Array.from({ length: 14 }, (_, i) => [100 + dir * (i + 1) * 0.3, i + 1]);
  const d = new Book({
    ...snap,
    bids: levels(-1),
    asks: levels(1).concat([[108, 1]]),
  }).read();
  for (const group of [d, d.wide])
    for (const side of [group.buy, group.sell]) {
      assert.equal(side.walls.length, 10);
      assert.deepEqual(
        side.walls.map((w) => w.q),
        [14, 13, 12, 11, 10, 9, 8, 7, 6, 5],
      );
    }
  assert.equal(d.sell.range, 5);
  assert.equal(d.wide.sell.range, 8);
  const st = storage(":memory:");
  st.add("A", 0, 0, 0);
  st.record("A", 1, d);
  const row = st.history("A", 1).rows[0];
  assert.equal(row.wide, undefined);
  assert.equal(row.buy.walls, undefined);
  assert.equal(row.sell.total, d.sell.total);
  st.db.close();
});
