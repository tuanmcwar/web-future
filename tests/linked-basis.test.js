import test from "node:test";
import assert from "node:assert/strict";
import { allLabels, connector } from "../src/modules/basis/basis-view.js";
import { bookContext } from "../src/modules/alerts/latest.js";
import { storage } from "../src/database/storage.js";
import { schema } from "../src/database/schema.js";
import { basis } from "../src/modules/basis/basis.js";

test("Chấm nối PUMP theo trị tuyệt đối, BASIS dùng ngưỡng hồi phục", () => {
  for (const sign of [-1, 1]) {
    for (const [n, color] of [
      [0.499, null],
      [0.5, "#fff"],
      [4.999, "#fff"],
      [5, "#ff7a88"],
      [6, "#ff7a88"],
    ]) {
      assert.equal(connector({ kind: "price" }, { b: n * sign }), color);
    }
  }
  const x = { t: 7, b: -2.5 };
  assert.equal(connector({ kind: "recovery", rule: { trigger: -3 } }, x), null);
  assert.equal(
    connector({ kind: "recovery", rule: { trigger: -2 } }, x),
    "#ff7a88",
  );
  assert.equal(connector({ kind: "recovery", t: 7 }, x), "#54dfb6");
  assert.equal(connector({ kind: "book", plain: true }, x), null);
});
test("Không bỏ nhãn khi 100 nến gần bằng giá", () => {
  const pts = Array.from({ length: 100 }, (_, j) => ({
    x: 87 + j * 11,
    top: 112,
    bottom: 114,
  }));
  const slots = allLabels(pts, 245);
  assert.equal(slots.size, 100);
  for (const [j, y] of slots)
    for (let k = Math.max(0, j - 4); k < j; k++)
      assert.ok(Math.abs(y - slots.get(k)) >= 13);
});
test("MANUAL không cần lịch sử, PUMP lấy đúng khung, coin hết hạn bị loại", (t) => {
  const store = storage(":memory:"),
    db = store.db,
    now = Date.now(),
    s = "BTCUSDT";
  t.after(() => db.close());
  db.exec(schema.basis + schema.price);
  store.add(s, 0, 0, now);
  assert.equal(bookContext(db, s, now).plain, true);
  store.tag(s, "PUMP 1H", now);
  for (const [frame, at] of [
    ["1h", now - 1000],
    ["4h", now],
  ])
    db.prepare("INSERT INTO price_hits VALUES(?,?,?,?)").run(
      at,
      frame,
      s,
      "{}",
    );
  const hit = bookContext(db, s, now);
  assert.equal(hit.frame, "1h");
  assert.equal(hit.plain, false);
  assert.equal(bookContext(db, s, now + 43200000), null);
});
test("Basis tại tín hiệu 5m chỉ lấy phần nến đã biết", async (t) => {
  const store = storage(":memory:"),
    end = 1800000000000 + 300000;
  t.after(() => store.db.close());
  const app = basis(store, {
    get: async (path) => {
      const q = new URLSearchParams(path.split("?")[1]),
        close = Number(q.get("endTime")) + 1;
      assert.ok(close <= end);
      const step = q.get("interval") === "5m" ? 300000 : 900000;
      return [
        [
          close - step,
          1,
          1,
          1,
          path.startsWith("index") ? 100 : 101,
          0,
          close - 1,
        ],
      ];
    },
  });
  const rows = await app.linked("BTCUSDT", end, false);
  assert.equal(rows.length, 2);
  assert.equal(rows.at(-1).b, 1);
});
