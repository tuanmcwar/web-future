import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { schema } from "../src/database/schema.js";
import { chartSignals } from "../src/modules/alerts/latest.js";
import { initialFilters, groupSignals } from "../src/modules/alerts/markers.js";

test("Mốc chart chọn đúng coin trong 7 ngày và loại kỳ OB bị tạm dừng", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(schema.basis + schema.obHits + schema.price);
  const now = 1800000000000,
    s = "BTCUSDT";
  for (const ts of [
    now - 7 * 86400000,
    now - 3600000,
    now - 7200000,
    now - 10800000,
  ]) {
    for (const coin of [s, "ETHUSDT"])
      db.prepare("INSERT INTO basis_hits VALUES('recovery',?,?,?,?)").run(
        ts,
        coin,
        "{}",
        "[]",
      );
  }
  db.prepare("INSERT INTO ob_hits VALUES(?,?,?)").run(now, s, '{"muted":true}');
  db.prepare("INSERT INTO ob_hits VALUES(?,?,?)").run(now - 3600000, s, "{}");
  db.prepare("INSERT INTO price_hits VALUES(?,?,?,?)").run(
    now - 3600000,
    "4h",
    s,
    "{}",
  );
  db.prepare("INSERT INTO basis_hits VALUES('pump',?,?,?,?)").run(
    now - 3600000,
    s,
    "{}",
    "[]",
  );
  const rows = chartSignals(db, s, now);
  assert.equal(rows.length, 6);
  const groups = groupSignals(rows, initialFilters("recovery"));
  assert.equal(groups.length, 3);
  assert.deepEqual(
    groups[0].labels.map(([name]) => name),
    ["OB Basis 15m", "Basis 15m"],
  );
  assert.equal(groupSignals(rows, {}).length, 0);
  assert.equal(
    groupSignals(rows, initialFilters("price"))[0].labels[0][0],
    "PUMP 4H",
  );
  assert.equal(groupSignals(rows, initialFilters("ob")).length, 1);
  assert.equal(
    groupSignals(rows, initialFilters("pump"))[0].labels[0][0],
    "Basis Pump 15m",
  );
});
test("Bộ lọc theo nguồn, trùng thời gian giữ từng khung PUMP", () => {
  const rows = ["1h", "4h", "1h"].map((frame) => ({
    kind: "price",
    t: 1,
    frame,
  }));
  assert.deepEqual(
    groupSignals(rows, initialFilters("price"))[0].labels.map(([name]) => name),
    ["PUMP 1H", "PUMP 4H"],
  );
  for (const [kind, expected] of Object.entries({
    price: ["recovery", "price"],
    recovery: ["recovery", "ob"],
    ob: ["ob"],
    pump: ["pump"],
  })) {
    const config = initialFilters(kind);
    assert.deepEqual(
      Object.keys(config).filter((k) => config[k]),
      expected,
    );
  }
});
