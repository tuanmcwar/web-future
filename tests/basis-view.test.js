import test from "node:test";
import assert from "node:assert/strict";
import {
  gesture,
  labels,
  viewport,
  placeLabels,
} from "../src/modules/basis/basis-view.js";

test("Zoom bám con trỏ với sai số tối đa nửa nến", () => {
  for (const at of [0, 0.1, 0.3, 0.6, 0.98, 1]) {
    const { count, offset } = gesture(101, { count: 30, offset: 0 }, 0.6, at);
    assert.ok(Math.abs(offset + (count - 1) * (1 - at) - 29 * (1 - at)) <= 0.5);
  }
});
test("Kéo, chụm và giới hạn khung quan sát", () => {
  const view = { count: 30, offset: 0 };
  assert.equal(gesture(101, view, 1, 0.2, 0.7).offset, 15);
  assert.deepEqual(gesture(101, view, 5, 0.3), { count: 100, offset: 0 });
  assert.deepEqual(gesture(101, view, 0.5, 0.5, 0.5), { count: 15, offset: 8 });
  assert.deepEqual(viewport(12, { count: 100, offset: 40 }), {
    count: 12,
    offset: 0,
  });
});
test("Giữ nhãn cảnh báo trên màn hình hẹp", () => {
  const rows = Array.from({ length: 100 }, (_, t) => ({ t }));
  const marked = labels(rows, 220, 31);
  assert.ok(marked.has(31));
  assert.ok(marked.size <= 4);
  assert.equal(labels(rows.slice(0, 20), 1100, 19).size, 20);
});
test("Nhãn tín hiệu sát nhau có vị trí riêng kể cả khi trục giờ bị rút gọn", () => {
  const points = Array.from({ length: 100 }, (_, j) => ({
    x: j * 9,
    top: 75,
    bottom: 195,
    required: j >= 91,
  }));
  const out = placeLabels(points, new Set([4, 95]), 380);
  for (let j = 91; j < 100; j++) {
    assert.ok(out.has(j));
    for (let k = 91; k < j; k++)
      if (points[j].x - points[k].x < 56)
        assert.ok(Math.abs(out.get(j) - out.get(k)) >= 15);
  }
  assert.ok(out.has(4));
});
test("Không bỏ nhãn bắt buộc khi biểu đồ nhỏ", () => {
  const points = Array.from({ length: 100 }, (_, j) => ({
    x: j * 2,
    top: 60,
    bottom: 90,
    required: true,
  }));
  const out = placeLabels(points, new Set(), 230);
  assert.equal(out.size, 100);
  for (const v of out.values()) assert.ok(v > 0 && v < 230);
});
