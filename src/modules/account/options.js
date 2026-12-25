import { schema } from "../../database/schema.js";
import { optionValue } from "../../shared/account-options.js";

export function accountOptions(db, userId) {
  db.exec(schema.options);
  const select = db.prepare(
    "SELECT version,body FROM user_preferences WHERE user_id=?",
  );
  const save =
    db.prepare(`INSERT INTO user_preferences(user_id,version,body) VALUES(?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET version=excluded.version,body=excluded.body`);
  function read() {
    const row = select.get(userId);
    return row
      ? { version: row.version, values: JSON.parse(row.body) }
      : { version: 0, values: {} };
  }
  function update(patch, seed = false) {
    if (!patch || typeof patch !== "object" || Array.isArray(patch))
      throw Error("Thiếu tùy chọn.");
    const current = read(),
      values = { ...current.values };
    for (const [key, value] of Object.entries(patch)) {
      if (seed && Object.hasOwn(values, key)) continue;
      values[key] = optionValue(key, value);
    }
    const body = JSON.stringify(values);
    if (body === JSON.stringify(current.values)) return current;
    const version = current.version + 1;
    save.run(userId, version, body);
    return { version, values };
  }
  return { read, update };
}
