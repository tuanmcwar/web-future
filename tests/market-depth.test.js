import test from "node:test";
import assert from "node:assert/strict";
import { storage } from "../src/database/storage.js";
import { depthAlerts } from "../src/modules/alerts/depth-alerts.js";

test("depth threshold migrates once, custom config persists", (t) => {
  for (const value of [100, 125]) {
    const store = storage(":memory:");
    t.after(() => store.db.close());
    store.db.exec(
      "CREATE TABLE depth_settings(id INTEGER PRIMARY KEY,body TEXT)",
    );
    store.db
      .prepare("INSERT INTO depth_settings VALUES(1,?)")
      .run(
        JSON.stringify({ threshold: value, direction: "sell", enabled: false }),
      );
    const d = depthAlerts(store);
    assert.equal(d.view().rule.threshold, value);
    assert.equal(d.enabled(), false);
    d.configure({ enabled: true, direction: "both", threshold: 100 });
    assert.equal(depthAlerts(store).view().rule.threshold, 100);
  }
});
