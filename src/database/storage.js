import { schema } from "./schema.js";
import { DatabaseSync } from "node:sqlite";
import { TTL, INTERVAL } from "../shared/market.js";
import { averageImbalance } from "../modules/orderbook/book.js";

function readDepth(body) {
  const row = JSON.parse(body);
  if (row.buy && row.sell)
    row.imb = averageImbalance(row.buy.total, row.sell.total);
  const a = row.average;
  if (a && Number.isFinite(a.buy) && Number.isFinite(a.sell))
    a.imb = averageImbalance(a.buy, a.sell);
  return row;
}

function cardHistory(record) {
  if (!record) return null;
  const row = readDepth(record.body);
  return {
    t: record.t,
    imb: row.onlyAverage ? null : (row.imb ?? null),
    average: row.average?.imb ?? null,
  };
}

export function storage(path) {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;");
  db.exec(schema.book);
  db.exec(schema.tags);
  db.exec(schema.pins);
  db.exec(schema.obPause);
  const sql = (q) => db.prepare(q);
  const newest = sql(
    "SELECT t,body FROM history WHERE s=? ORDER BY slot DESC LIMIT 1",
  );
  const latest = (symbol) => cardHistory(newest.get(symbol));
  return {
    db,
    latest,
    list: () => sql("SELECT * FROM coins ORDER BY rowid").all(),
    cards: () =>
      sql(`SELECT coins.*, (SELECT body FROM ob_pause WHERE s=coins.s) pausedHit, EXISTS(SELECT 1 FROM pins WHERE pins.s=coins.s) pinned, (SELECT json_group_array(tag) FROM
      (SELECT tag FROM coin_tags WHERE coin_tags.s=coins.s ORDER BY created,tag)) AS tags
      FROM coins ORDER BY coins.rowid`)
        .all()
        .map((r) => ({
          ...r,
          pausedHit: JSON.parse(r.pausedHit),
          tags: JSON.parse(r.tags),
          latest: latest(r.s),
        })),
    tag(s, tag, t) {
      const result = sql("INSERT OR IGNORE INTO coin_tags VALUES(?,?,?)").run(
        s,
        tag,
        t,
      );
      if (result.changes && tag !== "MANUAL") {
        sql("DELETE FROM coin_tags WHERE s=? AND tag='MANUAL'").run(s);
        if (sql("SELECT count(*) n FROM coin_tags WHERE s=?").get(s).n === 1)
          sql("DELETE FROM pins WHERE s=?").run(s);
      }
      return result;
    },
    group(s, group, link, t) {
      if (!["BASIS", "PUMP"].includes(group)) throw Error("Nhóm không hợp lệ");
      const condition =
        group === "BASIS" ? "tag='BASIS'" : "(tag='PUMP' OR tag LIKE 'PUMP %')";
      if (link) {
        if (!sql("SELECT 1 FROM coin_tags WHERE s=? AND " + condition).get(s))
          this.tag(s, group, t);
      } else {
        if (
          !sql("DELETE FROM coin_tags WHERE s=? AND " + condition).run(s)
            .changes
        )
          return;
        sql("DELETE FROM pins WHERE s=?").run(s);
        if (!sql("SELECT 1 FROM coin_tags WHERE s=?").get(s))
          this.tag(s, "MANUAL", t);
      }
    },
    add(s, x, y, t, tag = "MANUAL") {
      db.exec("SAVEPOINT add_coin");
      try {
        const result = sql("INSERT INTO coins VALUES(?,?,?,?)").run(
          s,
          x,
          y,
          t + TTL,
        );
        this.tag(s, tag, t);
        db.exec("RELEASE add_coin");
        return result;
      } catch (e) {
        db.exec("ROLLBACK TO add_coin; RELEASE add_coin");
        throw e;
      }
    },
    move(s, x, y) {
      const result = sql("UPDATE coins SET x=?,y=? WHERE s=?").run(x, y, s);
      if (result.changes) sql("INSERT OR IGNORE INTO pins VALUES(?)").run(s);
      return result;
    },
    renew: (s, t) =>
      sql("UPDATE coins SET expires=? WHERE s=? AND expires>?").run(
        t + TTL,
        s,
        t,
      ),
    remove: (s) => sql("DELETE FROM coins WHERE s=?").run(s),
    expire: (t) => sql("DELETE FROM coins WHERE expires<=?").run(t).changes,
    record: (s, t, data) =>
      sql(`INSERT INTO history VALUES(?,?,?,?)
        ON CONFLICT(s,slot) DO UPDATE SET
        t=excluded.t, body=json_set(excluded.body,'$.average',json_extract(history.body,'$.average'))
        WHERE json_extract(history.body,'$.onlyAverage')=1 AND json_extract(excluded.body,'$.mid') IS NOT NULL`).run(
        s,
        Math.floor(t / INTERVAL),
        t,
        JSON.stringify(data, (k, v) =>
          k === "walls" || k === "wide" ? undefined : v,
        ),
      ).changes,
    history: (s, page, signalTime) => {
      let signalPage = null,
        recordTime = null;
      if (Number.isSafeInteger(signalTime) && signalTime > 0) {
        const slot = Math.floor(signalTime / INTERVAL);
        recordTime =
          sql("SELECT t FROM history WHERE s=? AND slot=?").get(s, slot)?.t ??
          null;
        if (recordTime !== null)
          signalPage =
            1 +
            Math.floor(
              sql("SELECT COUNT(*) n FROM history WHERE s=? AND slot>?").get(
                s,
                slot,
              ).n / 10,
            );
      }
      if (page === "signal") page = signalPage || 1;
      const n = sql("SELECT count(*) AS n FROM history WHERE s=?").get(s).n;
      const pages = Math.max(1, Math.ceil(n / 10));
      page = Math.max(1, Math.min(pages, Math.floor(+page) || 1));
      return {
        n,
        signalPage,
        recordTime,
        page,
        pages,
        rows: sql(
          "SELECT t,body FROM history WHERE s=? ORDER BY slot DESC LIMIT 10 OFFSET ?",
        )
          .all(s, (page - 1) * 10)
          .map((r) => {
            const row = readDepth(r.body);
            return { t: r.t, ...row };
          }),
      };
    },
  };
}
