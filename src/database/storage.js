import { DatabaseSync } from "node:sqlite";
import { TTL, INTERVAL } from "../shared/market.js";
import { averageImbalance } from "../modules/orderbook/book.js";

export function storage(path) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS coins(s TEXT PRIMARY KEY,x REAL,y REAL,expires INTEGER);
 CREATE TABLE IF NOT EXISTS history(s TEXT REFERENCES coins(s) ON DELETE CASCADE,slot INTEGER,t INTEGER,body TEXT,PRIMARY KEY(s,slot));`);
  const sql = (q) => db.prepare(q);
  return {
    db,
    list: () => sql("SELECT * FROM coins ORDER BY rowid").all(),
    add: (s, x, y, t) =>
      sql("INSERT INTO coins VALUES(?,?,?,?)").run(s, x, y, t + TTL),
    move: (s, x, y) => sql("UPDATE coins SET x=?,y=? WHERE s=?").run(x, y, s),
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
            const row = JSON.parse(r.body);
            if (row.buy && row.sell)
              row.imb = averageImbalance(row.buy.total, row.sell.total);
            const a = row.average;
            if (a && Number.isFinite(a.buy) && Number.isFinite(a.sell))
              a.imb = averageImbalance(a.buy, a.sell);
            return { t: r.t, ...row };
          }),
      };
    },
  };
}
