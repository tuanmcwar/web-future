import assert from "node:assert/strict";
import test from "node:test";
import { history } from "../src/modules/trade/real-history.js";
import { exchange } from "../src/modules/trade/real-api.js";

test("Một mã lỗi không làm mất các mã khác, giữ dữ liệu cũ", async () => {
  const { rows, errors } = await history(
    async (path, q) => {
      if (path === "v1/income")
        return [{ symbol: "BADUSDT" }, { symbol: "BTCUSDT" }];
      if (q.symbol === "BADUSDT")
        throw Object.assign(Error("bad"), { code: -1121 });
      return [{ id: 123, time: 1, side: "BUY", qty: 1, price: 10 }];
    },
    [],
    100,
    [{ status: 2, symbol: "BADUSDT", filledAt: 1 }],
  );
  assert.ok(rows.some((x) => x.fill && x.symbol === "BTCUSDT"));
  assert.ok(rows.some((x) => x.symbol === "BADUSDT" && x.stale));
  assert.match(errors[0], /BADUSDT.*-1121/);
});
test("Lỗi thu nhập không tính Funding thành 0", async () => {
  const { rows, errors } = await history(
    async (path) => {
      if (path === "v1/income") throw Error();
      return [{ id: 1, time: 1, side: "BUY", qty: 1, price: 10 }];
    },
    [{ symbol: "BTCUSDT", positionAmt: 1 }],
    100,
  );
  assert.equal(rows.find((x) => !x.fill).funding, null);
  assert.equal(errors.length, 1);
});
test("Tách cửa sổ 1000 dòng không trùng mốc", async () => {
  const q = [];
  await history(
    async (path, params) => {
      q.push(params);
      return q.length === 1 ? Array(1000).fill({}) : [];
    },
    [],
    Date.now(),
  );
  assert.equal(q.length, 3);
  assert.equal(q[1].endTime + 1, q[2].startTime);
});
test("-5021 báo đúng nguyên nhân", async () => {
  const call = exchange({}, "REAL", async () =>
    Response.json({ code: -5021 }, { status: 400 }),
  );
  await assert.rejects(
    call("v1/order", {}, "POST", false),
    /FOK không thể khớp/,
  );
});
