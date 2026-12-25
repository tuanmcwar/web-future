import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { storage } from "./storage.js";

export const dataDir = () =>
  process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || "./data";
// One SQLite namespace per owner. Never derive the path from an HTTP parameter.
export function ownerStore(dir, userId) {
  if (!Number.isSafeInteger(userId) || userId < 1)
    throw Error("User ID không hợp lệ");
  mkdirSync(dir, { recursive: true });
  const store = storage(
    join(dir, userId === 1 ? "depth.sqlite" : "user-" + userId + ".sqlite"),
  );
  store.db.exec(
    "CREATE TABLE IF NOT EXISTS workspace_owner(singleton INTEGER PRIMARY KEY CHECK(singleton=1), user_id INTEGER UNIQUE NOT NULL)",
  );
  store.db
    .prepare("INSERT OR IGNORE INTO workspace_owner VALUES(1,?)")
    .run(userId);
  if (
    store.db.prepare("SELECT user_id FROM workspace_owner").get().user_id !==
    userId
  )
    throw Error("Sai chủ sở hữu dữ liệu");
  return { ...store, userId };
}
