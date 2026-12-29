import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { schema } from "../src/database/schema.js";
import { pumpScore } from "../src/shared/pump-score.js";
import {
  ratioQueue,
  attachPumpData,
  readSnapshot,
} from "../src/modules/alerts/price-ratios.js";
import { sources } from "../src/exchanges/binance/ratio-api.js";
const s = "ICNTUSDT",
  t = 1800000000000,
  frame = "1h";
const pair = (long) => ({ long, short: 100 - long });
test("Chỉ đếm >60 cùng hướng, ưu tiên đa số và không cộng thiếu dữ liệu", () => {
  for (const side of ["long", "short"]) {
    const high = pair(side === "long" ? 67 : 33),
      low = pair(side === "long" ? 32 : 68);
    assert.deepEqual(pumpScore([high, high, high]), { side, count: 3 });
    assert.deepEqual(pumpScore([high, high, low]), { side, count: 2 });
    assert.deepEqual(pumpScore([high, null, high]), { side, count: 2 });
    assert.deepEqual(pumpScore([null, null, high]), { side, count: 1 });
    assert.equal(pumpScore([high, pair(40), pair(60)]), null);
    assert.equal(pumpScore([null, high, null]), null);
  }
  assert.equal(pumpScore(undefined), null);
});
test("Không thay mốc trễ bằng kỳ khác hoặc coin khác", async () => {
  const got = await readSnapshot({ s, t, frame }, null, async (path) => {
    const q = new URLSearchParams(path.split("?")[1]);
    assert.equal(q.get("period"), frame);
    assert.equal(+q.get("endTime"), t);
    return [
      {
        symbol: s,
        timestamp: t - 3600000,
        longAccount: "0.7",
        shortAccount: "0.3",
      },
      { symbol: "OTHER", timestamp: t, longAccount: 0.7, shortAccount: 0.3 },
    ];
  });
  assert.deepEqual(got, [null, null, null]);
});
test("Bổ sung đúng nguồn bị trễ, không tạo thêm cảnh báo, giữ dữ liệu gốc", async (ctx) => {
  const db = new DatabaseSync(":memory:");
  ctx.after(() => db.close());
  db.exec(
    schema.price +
      "CREATE TABLE events(t);CREATE TRIGGER count_insert AFTER INSERT ON price_hits BEGIN INSERT INTO events VALUES(NEW.t); END;",
  );
  const add = db.prepare("INSERT INTO price_hits VALUES(?,?,?,?)");
  add.run(t, frame, s, '{"change":14,"full":true}');
  let now = t,
    events = 0,
    calls = 0;
  const q = ratioQueue(
    db,
    () => events++,
    async (path) => {
      calls++;
      if (path.includes(sources[2]) && now === t) throw Error();
      return [
        { symbol: s, timestamp: t, longAccount: "0.31", shortAccount: "0.69" },
      ];
    },
    () => now,
  );
  const cards = () =>
    attachPumpData(db, [{ s, tags: ["PUMP 1H", "PUMP 4H", "BASIS"] }], now)[0]
      .pumps;
  q.add({ s, t, frame });
  q.add({ s, t, frame });
  await Promise.all([q.tick(), q.tick()]);
  assert.equal(calls, 3);
  assert.equal(events, 1);
  assert.equal(pumpScore(cards()["PUMP 1H"].ratios).count, 2);
  now += 6000;
  await q.tick();
  assert.equal(calls, 4);
  assert.equal(events, 2);
  assert.deepEqual(pumpScore(cards()["PUMP 1H"].ratios), {
    side: "short",
    count: 3,
  });
  assert.equal(cards()["PUMP 4H"], undefined);
  const body = JSON.parse(db.prepare("SELECT body FROM price_hits").get().body);
  assert.ok(body.full);
  assert.equal(body.change, 14);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM events").get().n, 1);
  now += 3600000;
  add.run(now, frame, s, "{}");
  assert.equal(cards()["PUMP 1H"].ratios, null);
  add.run(now, "4h", s, JSON.stringify({ ratios: [pair(70), pair(70), null] }));
  assert.equal(pumpScore(cards()["PUMP 4H"].ratios).side, "long");
});
