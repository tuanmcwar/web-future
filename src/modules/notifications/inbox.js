import { schema } from "../../database/schema.js";
import { INTERVAL } from "../../shared/market.js";
import { kinds } from "./notice-options.js";

const week = 7 * 86400000,
  size = 20;
export function createInbox(db, emit = () => {}) {
  db.exec(schema.inbox);
  // Capture each web signal before delivery groups coins and removes the queue rows.
  db.exec(`CREATE TEMP TRIGGER IF NOT EXISTS capture_inbox AFTER INSERT ON notify_queue
 WHEN NEW.web=1 AND NEW.kind IN ('price','buy','sell','ob','pump','recovery')
 BEGIN INSERT OR IGNORE INTO web_inbox(t,kind,frame,s,body) VALUES(NEW.t,NEW.kind,NEW.frame,NEW.s,NEW.body); END;`);
  const sql = (q) => db.prepare(q);
  function changed(result) {
    if (result.changes) emit({ inbox: true });
  }
  function clean(now = Date.now()) {
    changed(sql("DELETE FROM web_inbox WHERE t<=?").run(now - week));
  }
  function view(q, now = Date.now()) {
    const cut = now - week;
    const unread = sql(
      "SELECT count(*) n FROM web_inbox WHERE t>? AND seen=0",
    ).get(cut).n;
    if (q.get("count") === "1") return { unread };
    const kind = q.get("kind"),
      query = (q.get("query") || "").trim().toUpperCase().slice(0, 32);
    const args = [cut];
    let where = "t>?";
    if (kinds.includes(kind)) {
      where += " AND kind=?";
      args.push(kind);
    }
    if (query) {
      where += " AND instr(s,?)>0";
      args.push(query);
    }
    const { total, pending } = sql(
      "SELECT count(*) total,count(*) FILTER(WHERE seen=0) pending FROM web_inbox WHERE " +
        where,
    ).get(...args);
    const only = q.get("unread") === "1";
    if (only) where += " AND seen=0";
    const pages = Math.ceil((only ? pending : total) / size);
    const page = Math.max(1, Math.min(pages, Math.floor(+q.get("page") || 1)));
    const rows = sql(
      "SELECT * FROM web_inbox WHERE " +
        where +
        " ORDER BY t DESC,kind DESC,frame DESC,s DESC LIMIT ? OFFSET ?",
    )
      .all(...args, size, (page - 1) * size)
      .map(({ body, seen, ...key }) => ({
        ...JSON.parse(body),
        ...key,
        seen: !!seen,
      }));
    return { now, unread, total, pending, page, pages, rows };
  }
  function mark({ op, item, seen }, now = Date.now()) {
    if (op === "inboxReadAll") {
      changed(
        sql("UPDATE web_inbox SET seen=1 WHERE seen=0 AND t>?").run(now - week),
      );
      return { ok: true };
    }
    const { s, t, kind, frame } = item || {};
    if (
      !kinds.includes(kind) ||
      typeof s !== "string" ||
      typeof frame !== "string" ||
      !Number.isSafeInteger(t) ||
      typeof seen !== "boolean"
    )
      throw Error("Thông báo không hợp lệ");
    const key = [t, kind, frame, s],
      match = "t=? AND kind=? AND frame=? AND s=?";
    if (
      t <= now - week ||
      !sql("SELECT 1 FROM web_inbox WHERE " + match).get(...key)
    )
      throw Error("Thông báo đã hết hạn.");
    changed(
      sql("UPDATE web_inbox SET seen=? WHERE " + match + " AND seen<>?").run(
        +seen,
        ...key,
        +seen,
      ),
    );
    const hasRecord =
      !["buy", "sell", "ob"].includes(kind) ||
      !!sql("SELECT 1 FROM history WHERE s=? AND slot=?").get(
        s,
        Math.floor(t / INTERVAL),
      );
    return { ok: true, hasRecord };
  }
  return { clean, view, mark };
}
