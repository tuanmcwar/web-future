import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { protectionStatus } from "../src/modules/trade/protection-status.js";
import { userStream } from "../src/modules/trade/user-stream.js";
import { exchange } from "../src/modules/trade/real-api.js";

const p = { symbol: "ETHUSDT", side: "LONG", qty: 1, entry: 100 };
const leg = {
  symbol: p.symbol,
  side: "SELL",
  positionSide: "BOTH",
  algoStatus: "NEW",
  closePosition: true,
  orderType: "STOP_MARKET",
  triggerPrice: 90,
  clientAlgoId: "app-sl",
};
const tp = {
  ...leg,
  orderType: "TAKE_PROFIT_MARKET",
  triggerPrice: 120,
  clientAlgoId: "app-tp",
};
test("Nhận TP/SL bên ngoài mà không nhận quyền sửa lệnh", () => {
  const s = protectionStatus(p, [leg, tp], []);
  assert.equal(s.missing, false);
  assert.equal(s.external, true);
  assert.equal(s.tp, 120);
  assert.equal(s.sl, 90);
});
test("Không gộp nhầm mã, hướng, lệnh đã hủy hay lệnh mở vị thế", () => {
  const others = [
    { side: "BUY" },
    { symbol: "BTCUSDT" },
    { algoStatus: "CANCELED" },
    { positionSide: "SHORT" },
    { closePosition: false, quantity: 1 },
  ];
  for (const x of others)
    assert.equal(
      protectionStatus(p, [leg, { ...tp, ...x }], []).protectionWarning,
      "Thiếu TP",
    );
});
test("Cộng mức TP, không cộng trùng và chỉ tính phần còn lại của LIMIT", () => {
  const a = { ...tp, closePosition: false, reduceOnly: true, quantity: "0.4" };
  const b = {
    symbol: p.symbol,
    orderId: 123,
    side: "SELL",
    type: "LIMIT",
    status: "PARTIALLY_FILLED",
    price: "130",
    reduceOnly: true,
    origQty: "1",
    executedQty: "0.5",
  };
  const s = protectionStatus(p, [leg, a, a], [b]);
  assert.equal(s.legs.tp.length, 2);
  assert.equal(s.protectionWarning, "TP chưa đủ khối lượng");
  assert.equal(
    protectionStatus(p, [leg, a], [{ ...b, executedQty: "0.4" }]).missing,
    false,
  );
});
test("Nhận SL thường và TP do web đặt cho SHORT", () => {
  const s = protectionStatus(
    { ...p, side: "SHORT" },
    [{ ...tp, triggerPrice: 80, side: "BUY", clientAlgoId: "fw-tp-123" }],
    [
      {
        symbol: p.symbol,
        side: "BUY",
        type: "STOP",
        stopPrice: "110",
        origQty: "1",
        reduceOnly: true,
      },
    ],
  );
  assert.equal(s.missing, false);
  assert.equal(s.sl, 110);
  assert.equal(s.legs.tp[0].external, false);
});
test("Giới hạn -1003 dừng các yêu cầu kế tiếp và không gửi lại lệnh", async () => {
  let count = 0;
  const call = exchange({}, "DEMO", async () => {
    count++;
    return Response.json(
      { code: -1003 },
      { status: 429, headers: { "Retry-After": "120" } },
    );
  });
  await assert.rejects(call("v1/openOrders", {}, "GET", false), /-1003/);
  await assert.rejects(call("v1/order", {}, "POST", false), /-1003/);
  assert.equal(count, 1);
  assert.ok(call.limited());
});
test("Dùng chung một stream, cập nhật khi lệnh đổi và ngắt khi hết hạn", async () => {
  let ws,
    updates = 0,
    starts = 0;
  class Socket extends EventEmitter {
    constructor(url) {
      super();
      assert.match(url, /^wss:\/\/fstream.binance.com\/private\/ws\//);
      ws = this;
      this.readyState = 1;
    }
    terminate() {
      this.readyState = 3;
    }
  }
  const s = userStream(
    async (path, params, method, signed) => {
      starts++;
      assert.equal(path, "v1/listenKey");
      assert.equal(method, "POST");
      assert.equal(signed, false);
      return { listenKey: "x".repeat(40) };
    },
    "REAL",
    () => updates++,
    Socket,
  );
  s.touch();
  s.touch();
  await new Promise((resolve) => setImmediate(resolve));
  ws.emit("open");
  assert.equal(s.touch(), true);
  assert.equal(starts, 1);
  ws.emit("message", '{"e":"ALGO_UPDATE"}');
  ws.emit("message", '{"e":"ACCOUNT_UPDATE"}');
  assert.equal(updates, 2);
  ws.emit("message", '{"e":"listenKeyExpired"}');
  assert.equal(ws.readyState, 3);
  assert.equal(s.touch(), false);
  s.stop();
});
