import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { accountOptions } from "../src/modules/account/options.js";

test("scene choice is optional, exclusive, persisted by user and validated", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(
    "CREATE TABLE users(user_id INTEGER PRIMARY KEY);INSERT INTO users VALUES(1),(2)",
  );
  const first = accountOptions(db, 1),
    second = accountOptions(db, 2);
  assert.equal(first.read().values.scene, undefined);
  first.update({ wallTop: 10 });
  for (const scene of ["snow", "noel", "tet", "off"]) {
    first.update({ scene });
    assert.deepEqual(accountOptions(db, 1).read().values, {
      wallTop: 10,
      scene,
    });
    assert.deepEqual(second.read().values, {});
  }
  for (const scene of [["tet", "snow"], "bad", null, true, {}])
    assert.throws(() => first.update({ scene }));
  assert.equal(first.read().values.scene, "off");
});

import { animate } from "../src/modules/appearance/scene.js";
import { launch } from "../src/modules/appearance/fireworks.js";

test("background pauses while hidden and releases its timer and observer", () => {
  const pending = new Map(),
    doc = new EventTarget();
  let observerDisconnected = false,
    id = 0;
  const api = {
    document: doc,
    window: { devicePixelRatio: 2 },
    ResizeObserver: class {
      observe() {}
      disconnect() {
        observerDisconnected = true;
      }
    },
    requestAnimationFrame(fn) {
      pending.set(++id, fn);
      return id;
    },
    cancelAnimationFrame(n) {
      pending.delete(n);
    },
  };
  const original = Object.getOwnPropertyDescriptors(globalThis);
  try {
    Object.assign(globalThis, api);
    const canvas = {
      clientWidth: 1440,
      clientHeight: 900,
      getContext: () => ({ setTransform() {} }),
    };
    for (const mode of ["snow", "noel", "tet"]) {
      const stop = animate(canvas, mode);
      assert.equal(pending.size, 1);
      doc.hidden = true;
      doc.dispatchEvent(new Event("visibilitychange"));
      assert.equal(pending.size, 0);
      doc.hidden = false;
      doc.dispatchEvent(new Event("visibilitychange"));
      assert.equal(pending.size, 1);
      stop();
      assert.ok(observerDisconnected);
      doc.dispatchEvent(new Event("visibilitychange"));
      assert.equal(pending.size, 0);
    }
  } finally {
    for (const key of Object.keys(api)) {
      if (original[key]) Object.defineProperty(globalThis, key, original[key]);
      else delete globalThis[key];
    }
  }
});
test("Tết fireworks reach two distinct height bands and fade before the next launch", () => {
  for (const low of [true, false]) {
    const b = launch(390, 844, low);
    assert.equal(b.y > 422, low);
    assert.ok(b.sparks.length && b.sparks.every((s) => s.life + 1 < 3));
  }
});
