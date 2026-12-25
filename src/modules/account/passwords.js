import { randomBytes, createHash, scrypt, scryptSync } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt),
  opts = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const random = () => randomBytes(32).toString("hex");
const digest = (s) => createHash("sha256").update(s).digest("hex");
const day = 86400000;
function transaction(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const v = fn();
    db.exec("COMMIT");
    return v;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function initIdentity(db) {
  db.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(user_id INTEGER PRIMARY KEY,username TEXT NOT NULL UNIQUE COLLATE NOCASE,display_name TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('admin','user')),salt TEXT NOT NULL,hash TEXT NOT NULL,initial INTEGER NOT NULL DEFAULT 1,require_local INTEGER NOT NULL DEFAULT 1,days INTEGER NOT NULL DEFAULT 30);
 CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,secret TEXT NOT NULL UNIQUE,device TEXT NOT NULL,last_seen INTEGER NOT NULL,expires INTEGER NOT NULL,automatic INTEGER NOT NULL,local INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS user_sessions ON sessions(user_id,expires);`);
  if (!db.prepare("SELECT 1 FROM users WHERE user_id=1").get()) {
    const salt = random();
    db.prepare(
      "INSERT OR IGNORE INTO users(user_id,username,display_name,role,salt,hash) VALUES(1,'admin','Future Admin','admin',?,?)",
    ).run(salt, scryptSync("admin", salt, 32, opts).toString("hex"));
  }
}
function validatePassword(p) {
  if (typeof p !== "string" || p.length < 12 || p.length > 128 || !p.trim())
    throw Error("Mật khẩu mới cần từ 12 đến 128 ký tự.");
}
export async function replacePassword(db, userId, password, oldHash) {
  validatePassword(password);
  const salt = random(),
    hash = (await derive(password, salt, 32, opts)).toString("hex");
  transaction(db, () => {
    const r = db
      .prepare(
        "UPDATE users SET salt=?,hash=?,initial=0,require_local=1 WHERE user_id=? AND hash=?",
      )
      .run(salt, hash, userId, oldHash);
    if (!r.changes) throw Error("Tài khoản đã thay đổi. Hãy thử lại.");
    db.prepare("DELETE FROM sessions WHERE user_id=?").run(userId);
  });
}

export { derive, opts, random, digest, day, transaction };
