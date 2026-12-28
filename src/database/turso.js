import { createClient } from "@libsql/client/http";
import { randomUUID } from "node:crypto";
import { schema } from "./schema.js";
import { storage } from "./storage.js";
import { assignOwner, ownerStore, dataDir } from "./owner.js";
import { initIdentity } from "../modules/account/passwords.js";

const ddl = Object.values(schema)
  .join("\n")
  .split(";")
  .map((x) => x.trim())
  .filter(Boolean);
const meta =
  "CREATE TABLE future_state(id INTEGER PRIMARY KEY CHECK(id=1), revision TEXT NOT NULL, ready INTEGER NOT NULL)";
const stateSQL = "SELECT revision,ready FROM future_state WHERE id=1";
const revisionSQL =
  "INSERT INTO future_state(id,revision,ready) VALUES(1,(SELECT revision FROM future_state WHERE id=1 AND revision=? AND ready=1),1) ON CONFLICT(id) DO UPDATE SET revision=CASE WHEN future_state.revision=excluded.revision AND future_state.ready=1 THEN ? ELSE NULL END";

export function tursoClient(env = process.env) {
  const url = env.TURSO_DATABASE_URL?.trim();
  const authToken = env.TURSO_AUTH_TOKEN?.trim();
  if (
    !/^(libsql|https):\/\/[a-z0-9.-]+\.turso\.io\/?$/i.test(url || "") ||
    !authToken
  )
    throw Error(
      "Kiểm tra TURSO_DATABASE_URL và TURSO_AUTH_TOKEN trên máy chủ.",
    );
  return createClient({
    url,
    authToken,
    fetch: (request) =>
      fetch(request, { signal: AbortSignal.timeout(15000), redirect: "error" }),
  });
}

// Table and column identifiers come only from the app's own SQLite schema.
function memoryStore() {
  const store = storage(":memory:");
  const { db } = store;
  db.exec(ddl.join(";"));
  const tables = db
    .prepare(
      "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid",
    )
    .all()
    .map(({ name }) => {
      const info = db.prepare("PRAGMA table_info(" + name + ")").all();
      const cols = info.map((c) => c.name);
      const keys = info.filter((c) => c.pk).map((c) => c.name);
      const insert =
        "INSERT INTO " +
        name +
        "(" +
        cols +
        ") VALUES(" +
        cols.map(() => "?") +
        ")";
      const where = " WHERE " + keys.map((k) => k + "=?").join(" AND ");
      const update = info
        .filter((c) => !c.pk)
        .map((c) => c.name + "=excluded." + c.name);
      return {
        name,
        cols,
        keys,
        insert,
        upsert:
          insert +
          " ON CONFLICT(" +
          keys +
          (update.length ? ") DO UPDATE SET " + update : ") DO NOTHING"),
        find: db.prepare("SELECT * FROM " + name + where),
        remove: "DELETE FROM " + name + where,
      };
    });
  return { store, tables };
}

async function state(client) {
  return (await client.execute(stateSQL)).rows[0];
}

async function isFresh(client) {
  const { rows } = await client.execute(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
  );
  if (!rows.length) return true;
  if (!rows.some((r) => r.name === "future_state"))
    throw Error(
      "Turso đã có bảng khác. Hãy dùng database trống riêng cho Future.",
    );
  return false;
}

function insertRows(db, table, rows) {
  const insert = db.prepare(table.insert);
  for (const row of rows) insert.run(...table.cols.map((k) => row[k]));
}

async function restore(client, db, tables) {
  for (const table of tables) {
    let cursor = 0;
    for (;;) {
      const { rows } = await client.execute({
        sql:
          "SELECT rowid AS cursor_id," +
          table.cols +
          " FROM " +
          table.name +
          " WHERE rowid>? ORDER BY rowid LIMIT 64",
        args: [cursor],
      });
      insertRows(db, table, rows);
      if (rows.length < 64) break;
      cursor = rows.at(-1).cursor_id;
    }
  }
  if (
    !db.prepare("SELECT 1 FROM users WHERE user_id=1 AND role='admin'").get() ||
    db.prepare("SELECT user_id FROM workspace_owner").get()?.user_id !== 1
  )
    throw Error("Thiếu tài khoản hoặc sai chủ sở hữu trên Turso.");
}

// TEMP triggers participate in SQLite transactions, including rollbacks, cascades
// and writes made by the notification triggers. Only changed keys are sent.
function track(db, tables) {
  db.exec(
    "CREATE TEMP TABLE pending(seq INTEGER PRIMARY KEY AUTOINCREMENT, source TEXT, pk TEXT)",
  );
  const byName = new Map();
  for (const table of tables) {
    byName.set(table.name, table);
    for (const op of ["INSERT", "UPDATE", "DELETE"]) {
      const prefix = op === "DELETE" ? "OLD." : "NEW.";
      const values = table.keys.map((k) => prefix + k);
      db.exec(`CREATE TEMP TRIGGER track_${table.name}_${op} AFTER ${op} ON ${table.name}
        BEGIN INSERT INTO pending(source,pk) VALUES('${table.name}',json_array(${values})); END;`);
    }
  }
  const pending = db.prepare(
    "SELECT source,pk,max(seq) AS seq FROM pending GROUP BY source,pk ORDER BY seq",
  );
  const ack = db.prepare("DELETE FROM pending WHERE seq<=?");
  return {
    capture() {
      const rows = pending.all();
      if (!rows.length) return null;
      const lastSeq = rows.at(-1).seq;
      // A second move/renew can put a newly inserted coin after its children.
      // Write surviving parents first, and delete removed parents last.
      const rank = (r) =>
        r.source === "coins"
          ? byName.get("coins").find.get(...JSON.parse(r.pk))
            ? -1
            : 1
          : 0;
      rows.sort((a, b) => rank(a) - rank(b));
      const statements = rows.map(({ source, pk }) => {
        const t = byName.get(source),
          keys = JSON.parse(pk);
        const row = t.find.get(...keys);
        return row
          ? { sql: t.upsert, args: t.cols.map((k) => row[k]) }
          : { sql: t.remove, args: keys };
      });
      return { statements, done: () => ack.run(lastSeq) };
    },
  };
}

export async function cloudStore(
  client,
  { onConflict = () => {}, existingOnly = false } = {},
) {
  const { store, tables } = memoryStore();
  const { db } = store;
  const fresh = await isFresh(client);
  let revision;
  if (fresh) {
    if (existingOnly) throw Error("Chưa có dữ liệu Future trên Turso.");
    assignOwner(store, 1);
    initIdentity(db);
    revision = randomUUID();
    await client.batch(
      [
        meta,
        ...ddl,
        ...inserts(db, tables),
        { sql: "INSERT INTO future_state VALUES(1,?,1)", args: [revision] },
      ],
      "write",
    );
  } else {
    const before = await state(client);
    if (before?.ready !== 1)
      throw Error("Dữ liệu Turso chưa được nhập đầy đủ.");
    revision = before.revision;
    // 3.2.0 databases already have user accounts and sessions.
    await client.batch(
      [
        schema.options,
        schema.tags,
        schema.trading,
        schema.real,
        schema.connection,
        schema.tradeWatch,
        schema.inbox,
        schema.obPause,
        schema.obHits,
        schema.obSettings,
        schema.pins,
        schema.paper,
      ],
      "write",
    );
    await restore(client, db, tables);
    if ((await state(client))?.revision !== revision)
      throw Error("Dữ liệu thay đổi khi tải. Hãy khởi động lại Future.");
  }
  const tracker = track(db, tables);
  let inflight,
    batch,
    failed = false,
    stale = false;
  async function send() {
    if (stale) throw Error("Một tiến trình khác đã ghi vào Turso.");
    batch ??= tracker.capture();
    if (!batch) return;
    batch.id ??= randomUUID();
    try {
      await client.batch(
        [{ sql: revisionSQL, args: [revision, batch.id] }, ...batch.statements],
        "write",
      );
    } catch {
      // A lost HTTP response can follow a successful commit.
      const current = await state(client).catch(() => null);
      if (current?.revision !== batch.id) {
        if (current && current.revision !== revision) {
          stale = true;
          onConflict();
        }
        throw Error(
          "Chưa xác nhận ghi Turso. Hãy kiểm tra kết nối và tải lại.",
        );
      }
    }
    revision = batch.id;
    batch.done();
    batch = null;
    failed = false;
  }
  const dirty = db.prepare("SELECT 1 FROM pending LIMIT 1");
  async function flush() {
    while (inflight) await inflight;
    do {
      inflight = send()
        .catch((e) => {
          failed = true;
          throw e;
        })
        .finally(() => {
          inflight = null;
        });
      await inflight;
    } while (!inflight && dirty.get());
  }
  return {
    ...store,
    userId: 1,
    flush,
    healthy: () => !failed,
    close: () => {
      client.close();
      db.close();
    },
  };
}

function* inserts(db, tables) {
  for (const t of tables)
    for (const row of db
      .prepare("SELECT * FROM " + t.name + " ORDER BY rowid")
      .iterate())
      yield { sql: t.insert, args: t.cols.map((k) => row[k]) };
}

export async function migrate(source, client) {
  const {
    store: { db },
    tables,
  } = memoryStore();
  try {
    if (!(await isFresh(client))) throw Error("Chỉ nhập vào Turso trống.");
    source.exec("BEGIN");
    try {
      for (const t of tables) {
        if (
          [
            "user_preferences",
            "coin_tags",
            "web_inbox",
            "ob_pause",
            "ob_hits",
            "ob_settings",
            "pins",
            "trading_demo_keys",
            "trading_real_keys",
            "trading_connection",
            "trading_watch",
            "paper_orders",
          ].includes(t.name) &&
          !source
            .prepare(
              "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",
            )
            .get(t.name)
        )
          continue;
        insertRows(
          db,
          t,
          source
            .prepare("SELECT " + t.cols + " FROM " + t.name + " ORDER BY rowid")
            .iterate(),
        );
      }
    } finally {
      source.exec("ROLLBACK");
    }
    if (
      db.prepare("SELECT user_id FROM workspace_owner").get()?.user_id !== 1 ||
      !db.prepare("SELECT 1 FROM users WHERE user_id=1 AND role='admin'").get()
    )
      throw Error("Sai database Future.");
    const revision = randomUUID();
    await client.batch(
      [
        meta,
        ...ddl,
        { sql: "INSERT INTO future_state VALUES(1,?,0)", args: [revision] },
      ],
      "write",
    );
    let group = [],
      count = 0;
    for (const stmt of inserts(db, tables)) {
      group.push(stmt);
      count++;
      if (group.length === 64) {
        await client.batch(group, "write");
        group = [];
      }
    }
    if (group.length) await client.batch(group, "write");
    for (const t of tables) {
      const sql = "SELECT count(*) AS n FROM " + t.name;
      if ((await client.execute(sql)).rows[0].n !== db.prepare(sql).get().n)
        throw Error("Số dòng không khớp.");
    }
    await client.execute("UPDATE future_state SET ready=1 WHERE id=1");
    return count;
  } finally {
    db.close();
  }
}

export function databaseType(env = process.env) {
  const type =
    env.DATABASE_TYPE?.trim().toLowerCase() ||
    (env.TURSO_DATABASE_URL || env.TURSO_AUTH_TOKEN ? "turso" : "sqlite");
  if (!["sqlite", "turso"].includes(type))
    throw Error("DATABASE_TYPE phải là sqlite hoặc turso.");
  return type;
}

export async function openDatabase() {
  if (databaseType() === "sqlite") return ownerStore(dataDir(), 1);
  const client = tursoClient();
  try {
    return await cloudStore(client, {
      onConflict: () => {
        console.error("Turso đã có tiến trình ghi mới. Dừng bản cũ.");
        process.exit(0);
      },
    });
  } catch (e) {
    client.close();
    if (
      e.message?.startsWith("Dữ liệu") ||
      e.message?.startsWith("Turso đã") ||
      e.message?.startsWith("Mật khẩu") ||
      e.message?.startsWith("Thiếu tài khoản")
    )
      throw e;
    throw Error(
      "Không thể mở Turso. Kiểm tra URL, token đọc/ghi và trạng thái nhập dữ liệu. " +
        (e.code || "Kiểm tra database Future."),
    );
  }
}
