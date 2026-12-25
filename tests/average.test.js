import test from "node:test";
import assert from "node:assert/strict";
import { DepthAverage, saveDepth } from "../src/modules/orderbook/average.js";
import { storage } from "../src/database/storage.js";
import { INTERVAL as T } from "../src/shared/market.js";

const book = (b, s) => ({
  mid: 1,
  buy: { total: b, range: 5 },
  sell: { total: s, range: 5 },
  imb: ((b - s) * 100) / Math.min(b, s),
});
function setup() {
  const db = storage(":memory:");
  db.add("A", 0, 0, 0);
  const a = {
    s: "A",
    accumulator: new DepthAverage(),
    status: "Live",
    expires: 12 * 3600000,
  };
  return {
    db,
    a,
    send: (t, data, status = "Live") =>
      saveDepth(Object.assign(a, { data, status, received: t }), t, db),
    rows: () => db.history("A", 1).rows,
  };
}
test("900 giây, không đếm trùng, tách mẫu 19:30 sang kỳ sau", () => {
  const { send, rows } = setup();
  for (let i = 0; i < 900; i++) {
    send(i * 1000, i < 450 ? book(900, 100) : book(20, 80));
    send(i * 1000 + 100, book(5000, 10));
  }
  send(T, book(30, 70));
  const [r, first] = rows();
  assert.equal(r.average.count, 900);
  assert.equal(r.average.buy, 460);
  assert.equal(r.average.sell, 90);
  assert.equal(r.average.imb, (100 * (460 - 90)) / 90);
  assert.equal(r.imb, -4000 / 30);
  assert.equal(first.average, null);
});
test("Thiếu mẫu, độ sâu hạn chế, không lặp REST cũ", () => {
  const { send, a, db, rows } = setup();
  const d = book(7, 3);
  d.sell.range = 2;
  send(T - 2000, d, "REST");
  saveDepth(a, T - 1000, db);
  send(T, book(3, 7));
  const avg = rows()[0].average;
  assert.equal(avg.count, 1);
  assert.equal(avg.limited, 1);
});
test("Mất kết nối đúng mốc, lưu Average rồi thêm Snapshot khi có dữ liệu", () => {
  const { send, rows } = setup();
  send(T - 1000, book(5, 5));
  send(T, null, "Offline");
  assert.equal(rows()[0].onlyAverage, true);
  send(T + 10000, book(9, 1));
  assert.equal(rows()[0].average.buy, 5);
  assert.equal(rows()[0].buy.total, 9);
  assert.equal(rows()[0].t, T + 10000);
  assert.equal(rows().length, 2);
});
test("Bỏ qua kỳ mất dữ liệu và không dùng lại ảnh cũ", () => {
  const { send, rows, a, db } = setup();
  send(1, book(4, 6));
  saveDepth(a, T, db);
  send(3 * T, book(8, 2));
  assert.equal(rows()[0].average, null);
  assert.equal(rows()[1].average.count, 1);
  assert.equal(rows()[1].t, T);
});
test("Tương thích lịch sử cũ, xóa theo coin", () => {
  const { db, rows, send } = setup();
  db.record("A", 1, book(1, 2));
  send(30, book(10, 20));
  send(T, book(12, 8));
  assert.equal(rows()[1].buy.total, 1);
  assert.equal(rows()[1].average, undefined);
  db.remove("A");
  assert.equal(rows().length, 0);
});
