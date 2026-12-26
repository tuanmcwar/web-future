import { randomUUID } from "node:crypto";
import { schema } from "../../database/schema.js";
import { seal, unseal } from "./demo-keys.js";

export function connection({ db, userId }, env) {
  db.exec(schema.trading + schema.real + schema.connection);
  const raw = env.TRADING_MASTER_KEY?.trim();
  const master = /^[a-f0-9]{64}$/i.test(raw || "")
    ? Buffer.from(raw, "hex")
    : null;
  const selected = () =>
    db
      .prepare("SELECT mode, revision FROM trading_connection WHERE user_id=?")
      .get(userId) ?? { mode: null, revision: "" };
  function table(mode) {
    if (mode === "DEMO") return "trading_demo_keys";
    if (mode === "REAL") return "trading_real_keys";
    throw Error("Chọn DEMO hoặc REAL.");
  }
  const stored = (mode) =>
    db
      .prepare("SELECT sealed FROM " + table(mode) + " WHERE user_id=?")
      .get(userId)?.sealed;
  const aad = (mode) =>
    Buffer.from("Future:" + mode.toLowerCase() + ":" + userId);
  function status() {
    return {
      ...selected(),
      ready: !!master,
      saved: { DEMO: !!stored("DEMO"), REAL: !!stored("REAL") },
    };
  }
  function credentials(mode, input = {}) {
    const data = stored(mode);
    if (!master) throw Error("Cần TRADING_MASTER_KEY trên máy chủ.");
    const key = input.key?.trim(),
      secret = input.secret?.trim();
    if (key || secret) {
      if (
        ![key, secret].every(
          (v) => typeof v === "string" && /^[a-zA-Z0-9_-]{16,256}$/.test(v),
        )
      )
        throw Error("Nhập đủ API Key và API Secret.");
      return { key, secret };
    }
    if (!data) throw Error("Chưa lưu API " + mode + ".");
    try {
      return unseal(data, master, aad(mode));
    } catch {
      throw Error("Không giải mã được API. Kiểm tra TRADING_MASTER_KEY.");
    }
  }
  function commit(mode, pair) {
    const next = pair
      ? mode
      : selected().mode === mode
        ? null
        : selected().mode;
    const revision = randomUUID();
    const name = table(mode);
    db.exec("BEGIN IMMEDIATE");
    try {
      if (!pair)
        db.prepare("DELETE FROM " + name + " WHERE user_id=?").run(userId);
      else {
        const encrypted = seal(pair, master, aad(mode));
        if (mode === "DEMO")
          db.prepare(
            "INSERT OR REPLACE INTO trading_demo_keys VALUES(?,?,?)",
          ).run(userId, encrypted, revision);
        else
          db.prepare(
            "INSERT OR REPLACE INTO trading_real_keys VALUES(?,?)",
          ).run(userId, encrypted);
      }
      db.prepare("INSERT OR REPLACE INTO trading_connection VALUES(?,?,?)").run(
        userId,
        next,
        revision,
      );
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    return status();
  }
  return { selected, status, credentials, commit };
}
