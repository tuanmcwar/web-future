import test from "node:test";
import assert from "node:assert/strict";
import {
  makeBasisRatios,
  ratioWindows,
} from "../src/modules/basis/basis-ratios.js";
import { storage } from "../src/database/storage.js";
import { INTERVAL } from "../src/shared/market.js";
import { frames } from "../src/shared/frames.js";

const s = "BMTUSDT",
  now = 20000 * frames["4h"] + INTERVAL;
function fake(path) {
  const q = new URLSearchParams(path.split("?")[1]),
    step = frames[q.get("period")];
  const rows = [];
  for (
    let t = Math.ceil(+q.get("startTime") / step) * step;
    t <= +q.get("endTime");
    t += step
  )
    rows.push({
      symbol: s,
      timestamp: t,
      longAccount: "0.56",
      shortAccount: "0.44",
    });
  assert.ok(rows.length <= 500);
  return rows;
}
test("Long/Short 7 ngày, ghép đúng ba nguồn, không lặp mốc khi chia lô", async () => {
  const target = now - 7 * 86400000;
  const load = makeBasisRatios(fake, () => now);
  for (const f of ["5m", "15m", "30m", "1h", "4h"]) {
    const { rows, signalTime } = await load(s, f, target);
    assert.equal(signalTime, Math.floor(target / frames[f]) * frames[f]);
    assert.equal(rows[0].t, Math.floor(now / frames[f]) * frames[f]);
    assert.ok(rows.length >= Math.floor((7 * 86400000) / frames[f]));
    for (const [j, r] of rows.entries()) {
      assert.ok(r.values.every((x) => Math.abs(x.long - 56) < 1e-8));
      if (j) assert.equal(rows[j - 1].t - r.t, frames[f]);
    }
  }
  assert.throws(() => ratioWindows("1m", target, now));
  assert.throws(() => ratioWindows("5m", target - 1, now));
});
test("Dùng mốc trước, không dùng mốc tương lai khi thiếu dữ liệu", async () => {
  const target = now - INTERVAL;
  const load = makeBasisRatios(
    (path) => fake(path).filter((x) => x.timestamp !== target),
    () => now,
  );
  assert.equal((await load(s, "15m", target)).signalTime, target - INTERVAL);
  const later = makeBasisRatios(
    (path) => fake(path).filter((x) => x.timestamp > target),
    () => now,
  );
  assert.equal((await later(s, "15m", target)).signalTime, null);
});
test("Một nguồn lỗi vẫn hiện hai nguồn và cảnh báo", async () => {
  const load = makeBasisRatios(
    (path) => {
      if (path.includes("topLongShortAccount")) throw Error("offline");
      return fake(path);
    },
    () => now,
  );
  const d = await load(s, "15m", now);
  assert.ok(d.partial);
  assert.equal(d.rows[0].values[1], null);
});
test("Lịch sử đúng kỳ dù snapshot trễ, gia hạn vẫn giữ, xóa rồi thêm lại không còn", () => {
  const db = storage(":memory:");
  db.add(s, 0, 0, now - 25 * INTERVAL);
  for (let j = 0; j < 24; j++)
    db.record(s, now - j * INTERVAL + 5000, { mid: 1 });
  const target = now - 20 * INTERVAL;
  db.renew(s, now);
  const d = db.history(s, "signal", target);
  assert.equal(d.page, 3);
  assert.equal(d.signalPage, 3);
  assert.equal(d.recordTime, target + 5000);
  assert.equal(d.n, 24);
  assert.equal(db.history(s, 1, now - 40 * INTERVAL).signalPage, null);
  db.remove(s);
  db.add(s, 1, 2, now);
  assert.equal(db.history(s, 1, target).signalPage, null);
  db.db.close();
});
