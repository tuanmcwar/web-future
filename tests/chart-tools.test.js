import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { schema } from "../src/database/schema.js";
import { fundingReader } from "../src/server/chart-funding.js";
import {
  reportTags,
  watchTags,
} from "../src/modules/orderbook/history-tags.js";

test("Tag cùng kỳ, không lẫn coin hoặc kỳ bị tạm dừng", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(schema.basis + schema.obHits + schema.price + schema.depth);
  db.exec(`INSERT INTO basis_hits VALUES('recovery',900000,'X','{}','[]');
    INSERT INTO ob_hits VALUES(900000,'X','{}'),(1800000,'X','{"muted":true}');
    INSERT INTO price_hits VALUES(910000,'1h','X','{}'),(910000,'4h','Y','{}');
    INSERT INTO depth_hits VALUES(899999,'X','{}');`);
  const rows = reportTags(db, "X", [{ t: 1800001 }, { t: 900002 }, { t: 1 }]);
  assert.deepEqual(rows[0].reports, []);
  assert.deepEqual(rows[1].reports.map((r) => r[0]).sort(), [
    "BASIS 15M",
    "OB BASIS 15M",
    "PUMP 1H",
  ]);
  assert.deepEqual(rows[2].reports, [["ORDER BOOK 15M", "depth"]]);
  assert.deepEqual(
    watchTags({ data: { tags: ["PUMP 1H", "PUMP 4H", "BASIS", "TRADE"] } }),
    ["BASIS", "PUMP"],
  );
  assert.deepEqual(watchTags({ data: { tags: [] } }), ["MANUAL"]);
  assert.deepEqual(watchTags(null), []);
});
test("Funding đúng môi trường, gộp yêu cầu và làm mới khi sang kỳ", async () => {
  let calls = 0,
    now = 100;
  const read = fundingReader(
    (_, mode) =>
      async (path, { symbol }, method, signed) => {
        calls++;
        assert.deepEqual(
          [path, method, signed],
          ["v1/premiumIndex", "GET", false],
        );
        return {
          symbol,
          lastFundingRate: mode === "REAL" ? "0" : "-0.001",
          nextFundingTime: now + 5000,
        };
      },
    () => now,
  );
  const [r] = await Promise.all([read("X", "REAL"), read("X", "REAL")]);
  assert.equal(calls, 1);
  assert.equal(r.rate, 0);
  assert.equal((await read("X", "DEMO")).rate, -0.001);
  await read("Y", "REAL");
  assert.equal(calls, 3);
  now = 5100;
  assert.equal((await read("X", "REAL")).due, 10100);
  assert.equal(calls, 4);
});
test("Funding thiếu dữ liệu không hiển thị thành số 0", async () => {
  const read = fundingReader(() => async () => ({
    symbol: "X",
    nextFundingTime: Date.now() + 5000,
    lastFundingRate: null,
  }));
  await assert.rejects(read("X", "REAL"));
});
