import { schema } from "../../database/schema.js";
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
  db.exec(`PRAGMA busy_timeout=5000;`);
  db.exec(schema.account);
  if (!db.prepare("SELECT 1 FROM users WHERE user_id=1").get()) {
    const salt = random();
    const initialPassword = process.env.INITIAL_ADMIN_PASSWORD;
    if (initialPassword) validatePassword(initialPassword);
    db.prepare(
      "INSERT OR IGNORE INTO users(user_id,username,display_name,role,salt,hash,initial) VALUES(1,'admin','Future Admin','admin',?,?,?)",
    ).run(
      salt,
      scryptSync(initialPassword || "admin", salt, 32, opts).toString("hex"),
      initialPassword ? 0 : 1,
    );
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
