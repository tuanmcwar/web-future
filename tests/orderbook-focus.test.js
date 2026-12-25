import test from "node:test";
import assert from "node:assert/strict";
import {
  focusViewport,
  matchingSymbols,
} from "../src/modules/orderbook/focus.js";

test("Thẻ được căn giữa vùng trống sau khi đổi coin, kéo box và thu sidebar", () => {
  for (const space of [160, 280, 360, 500]) {
    for (const height of [540, 873]) {
      const card = { x: -454, y: 844, width: 344, height: 303 };
      const pos = focusViewport(card, space, height);
      assert.ok(pos.zoom > 0 && pos.zoom <= 1);
      assert.ok(card.width * pos.zoom <= space - 16);
      assert.ok(
        Math.abs(pos.x + (card.x + card.width / 2) * pos.zoom - space / 2) <
          1e-6,
      );
      assert.ok(
        Math.abs(pos.y + (card.y + card.height / 2) * pos.zoom - height / 2) <
          1e-6,
      );
      assert.equal(card.x, -454);
    }
  }
});
test("Danh sách chỉ gồm coin đang theo dõi và tìm được cả tên viết tắt", () => {
  const coins = ["SUSHIUSDT", "1INCHUSDT", "BTCUSDT", "ETHUSDT"];
  const nodes = coins.map((id) => ({ id }));
  assert.deepEqual(matchingSymbols(nodes, ""), coins);
  assert.deepEqual(matchingSymbols(nodes, " 1inch "), ["1INCHUSDT"]);
  assert.deepEqual(matchingSymbols(nodes, "btcusdt.p"), ["BTCUSDT"]);
  assert.deepEqual(matchingSymbols(nodes.slice(1), "sushi"), []);
  assert.deepEqual(matchingSymbols(nodes, "zzz"), []);
});
