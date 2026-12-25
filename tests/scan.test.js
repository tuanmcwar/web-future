import test from "node:test";
import assert from "node:assert/strict";
import { storage } from "../src/database/storage.js";
import { scanner, pairAt, universe } from "../src/modules/search/scan.js";
import {
  defaults,
  boundary,
  criteria,
  decision,
} from "../src/modules/search/filter.js";

const pair = (long) => ({ long, short: 100 - long });
const waitJob = async (scan) => {
  while (scan.status().job.running) await new Promise((r) => setTimeout(r, 2));
  return scan.status();
};
test("Mặc định LONG >55 cả ba, phân biệt biên và thiếu dữ liệu", () => {
  const f = defaults();
  assert.equal(decision(f, [pair(55), pair(60), pair(70)]), "rejected");
  f.rules[0].op = ">=";
  assert.equal(decision(f, [pair(55), pair(60), pair(70)]), "matched");
  assert.equal(decision(f, [pair(55), null, pair(70)]), "missing");
  f.rules[1].enabled = false;
  assert.equal(decision(f, [pair(55), null, pair(70)]), "matched");
  f.mode = "OR";
  f.rules[2].side = "short";
  assert.equal(decision(f, [null, null, pair(40)]), "matched");
  f.rules[2].op = "<";
  assert.equal(decision(f, [pair(30), null, pair(45)]), "rejected");
  f.rules[2].op = "<=";
  assert.equal(decision(f, [pair(30), null, pair(45)]), "matched");
});
test("Giờ Việt Nam, 4H theo UTC, từ chối sai kỳ và quá 30 ngày", () => {
  const t = Date.parse("2026-12-23T11:38:00+07:00");
  assert.equal(boundary("4h", t), Date.parse("2026-12-23T11:00:00+07:00"));
  const f = defaults();
  assert.equal(criteria(f, t).target, Date.parse("2026-12-23T11:30:00+07:00"));
  for (const target of [t, t + 900000, t - 31 * 86400000])
    assert.throws(() => criteria({ ...f, latest: false, target }, t));
  f.rules.forEach((r) => (r.enabled = false));
  assert.throws(() => criteria(f, t));
});
test("Lọc toàn bộ hợp đồng vĩnh cửu USDT đang giao dịch", () => {
  const x = {
    symbol: "BMTUSDT",
    status: "TRADING",
    contractType: "PERPETUAL",
    quoteAsset: "USDT",
  };
  assert.deepEqual(
    universe([
      x,
      { ...x, status: "BREAK", symbol: "B" },
      { ...x, quoteAsset: "USDC", symbol: "C" },
      { ...x, contractType: "CURRENT_QUARTER", symbol: "D" },
    ]),
    [x.symbol],
  );
});
test("Không lấy nhầm kỳ hoặc mã, không làm tròn sai ở 55%", () => {
  const a = {
    symbol: "A",
    timestamp: 42,
    longAccount: "0.5500",
    shortAccount: "0.4500",
  };
  assert.equal(pairAt([a], "A", 42).long, 55);
  assert.equal(pairAt([a], "A", 41), null);
  assert.equal(pairAt([a], "B", 42), null);
});
test("Quét 600 mã mô phỏng, một lượt tại một thời điểm, ghi SQLite và giữ kết quả khi lỗi", async () => {
  const { db } = storage(":memory:");
  const markets = async () => Array.from({ length: 600 }, (_, i) => String(i));
  const scan = scanner(db, {
    markets,
    get: async (s) =>
      +s % 3 === 0 ? pair(65) : +s % 3 === 1 ? null : pair(51),
  });
  scan.start(defaults());
  assert.throws(() => scan.start(defaults()));
  const { result } = await waitJob(scan);
  assert.equal(result.rows.length, 200);
  assert.equal(result.unknown.length, 200);
  assert.equal(result.rejected, 200);
  const reboot = scanner(db, { markets, get: async () => null });
  reboot.start(defaults());
  const after = await waitJob(reboot);
  assert.ok(after.job.error);
  assert.deepEqual(after.result, result);
  reboot.start(defaults());
  reboot.stop();
  assert.deepEqual((await waitJob(reboot)).result, result);
  db.close();
});
