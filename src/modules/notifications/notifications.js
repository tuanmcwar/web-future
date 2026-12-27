import { tradeChannel } from "./trade-channel.js";
import { schema } from "../../database/schema.js";
import {
  kinds,
  validateDisplay,
  selected,
  defaults,
} from "./notice-options.js";
import { drawRecovery } from "../basis/recovery-image.js";
import { message } from "./message.js";

export function notifications(db, emit, post = fetch, env = process.env) {
  const sql = (q) => db.prepare(q);
  // Connection-local triggers capture only new, committed signals, never previous history.
  db.exec(schema.notice);
  db.exec(schema.obHits);
  const trading = tradeChannel(db, env);
  let config = JSON.parse(
    sql("SELECT body FROM notify_config WHERE id=1").get()?.body ?? "null",
  ) || { enabled: false, web: true, token: "", channel: "", candles: 30 };
  function persist(c) {
    sql("INSERT OR REPLACE INTO notify_config VALUES(1,?)").run(
      JSON.stringify(c),
    );
    config = c;
  }
  if (!config.display?.colors?.ob)
    for (const key of ["tgTypes", "webTypes"]) {
      if (
        config[key] &&
        kinds.every((k) => k === "ob" || config[key].includes(k))
      )
        config[key] = kinds;
    }
  persist({
    tgTypes: kinds,
    webTypes: kinds,
    ...config,
    display: {
      ...defaults,
      ...config.display,
      colors: { ...defaults.colors, ...config.display?.colors },
    },
  });
  for (const [source, kind, frame] of [
    ["price", "'price'", "NEW.frame"],
    ["basis", "NEW.kind", "'15m'"],
    ["ob", "'ob'", "'15m'"],
    ["depth", "json_extract(NEW.body,'$.side')", "'15m'"],
  ]) {
    db.exec(`CREATE TEMP TRIGGER IF NOT EXISTS enqueue_${source} AFTER INSERT ON ${source}_hits ${source === "ob" ? "WHEN NOT coalesce(json_extract(NEW.body,'$.muted'),0)" : ""} BEGIN
    INSERT OR IGNORE INTO notify_queue(kind,t,s,frame,body,web,tg)
    SELECT ${kind},NEW.t,NEW.s,${frame},NEW.body,json_extract(body,'$.web') AND ${kind} IN (SELECT value FROM json_each(notify_config.body,'$.webTypes')),
    json_extract(body,'$.enabled') AND ${kind} IN (SELECT value FROM json_each(notify_config.body,'$.tgTypes')) FROM notify_config WHERE id=1;
    END;`);
  }
  let busy = false,
    next = 0,
    error = "",
    last = null;
  function view() {
    const { token, ...safe } = config;
    return {
      ...safe,
      hasToken: !!token,
      error,
      last,
      ...sql("SELECT count(*) pending FROM notify_queue WHERE tg=1").get(),
      ...sql("SELECT count(*) failed FROM notify_queue WHERE tg=-1").get(),
    };
  }
  function configure(v) {
    const webOnly = v.scope === "web";
    if (webOnly)
      v = { ...config, web: v.web, display: v.display, webTypes: v.webTypes };
    if (v.scope === "tg")
      v = {
        ...config,
        token: v.token,
        channel: v.channel,
        enabled: v.enabled,
        candles: v.candles,
        tgTypes: v.tgTypes,
        redirectPending: v.redirectPending,
      };
    const tgTypes = selected(v.tgTypes ?? config.tgTypes),
      webTypes = selected(v.webTypes ?? config.webTypes),
      display = validateDisplay(v.display ?? config.display);
    const token = v.token?.trim() || config.token,
      channel = v.channel.trim();
    if (
      typeof v.web !== "boolean" ||
      typeof v.enabled !== "boolean" ||
      ![20, 30, 50, 100].includes(v.candles)
    )
      throw Error("Cài đặt không hợp lệ");
    if ((token || v.enabled) && !/^\d+:[a-zA-Z0-9_-]{20,120}$/.test(token))
      throw Error("Kiểm tra Bot Token");
    if (
      (channel || v.enabled) &&
      !/^(-?\d{1,20}|@[a-zA-Z0-9_]{4,32})$/.test(channel)
    )
      throw Error("Kiểm tra ID kênh hoặc @username");
    if (
      channel !== config.channel &&
      v.redirectPending !== true &&
      sql("SELECT 1 FROM notify_queue WHERE tg!=0 LIMIT 1").get()
    )
      throw Error("Xác nhận chuyển các tin chờ gửi sang kênh mới.");
    persist({
      token,
      tgTypes,
      webTypes,
      display,
      channel,
      enabled: v.enabled,
      web: v.web,
      candles: v.candles,
    });
    db.exec(
      "UPDATE notify_queue SET tg=0 WHERE tg!=0 AND kind!='trade' AND kind NOT IN (SELECT value FROM notify_config,json_each(notify_config.body,'$.tgTypes'))",
    );
    if (webOnly) return;
    if (v.enabled)
      db.exec("UPDATE notify_queue SET tg=1,tries=0,due=0 WHERE tg=-1");
    error = "";
  }
  async function send({ text, reply_markup }, png, destination = config) {
    const form = new FormData();
    form.set("chat_id", destination.channel);
    form.set("parse_mode", "HTML");
    if (reply_markup) form.set("reply_markup", JSON.stringify(reply_markup));
    form.set(png ? "caption" : "text", text);
    if (png)
      form.set("photo", new Blob([png], { type: "image/png" }), "recovery.png");
    let result;
    try {
      const res = await post(
        "https://api.telegram.org/bot" +
          destination.token +
          "/" +
          (png ? "sendPhoto" : "sendMessage"),
        {
          method: "POST",
          body: form,
          redirect: "error",
          signal: AbortSignal.timeout(20000),
        },
      );
      result = await res.json();
    } catch {
      throw Error("Không kết nối được Telegram");
    }
    if (!result?.ok) {
      const e = Error(
        "Telegram " +
          Number(result?.error_code || 0) +
          " · Kiểm tra token, kênh và quyền đăng bài",
      );
      e.retry = Number(result?.parameters?.retry_after) || 0;
      throw e;
    }
    last = Date.now();
    error = "";
  }
  async function test() {
    if (!config.token || !config.channel)
      throw Error("Lưu Bot Token và kênh trước");
    await send({
      text: "✅ Future · Kết nối Telegram thành công",
    });
  }
  function deliverWeb() {
    const items = sql(
      "SELECT kind,t,frame,group_concat(s) symbols FROM notify_queue WHERE web=1 GROUP BY kind,t,frame",
    ).all();
    if (items.length) {
      const allowed = items.filter((i) => config.webTypes.includes(i.kind));
      if (config.web && allowed.length)
        emit({ notices: allowed, display: config.display, alerts: true });
      db.exec("UPDATE notify_queue SET web=0 WHERE web=1");
    }
    db.exec("DELETE FROM notify_queue WHERE web=0 AND tg=0");
  }
  async function tick() {
    deliverWeb();
    const route = trading.destination(config);
    if ((!config.enabled && !route) || busy || Date.now() < next) return;
    const item = sql(
      "SELECT * FROM notify_queue WHERE tg=1 AND due<=? AND ((kind='trade' AND ?=1) OR (kind!='trade' AND ?=1)) ORDER BY id LIMIT 1",
    ).get(Date.now(), route ? 1 : 0, config.enabled ? 1 : 0);
    if (!item) return;
    busy = true;
    try {
      let png;
      if (item.kind === "recovery") {
        const row = sql(
          "SELECT chart FROM basis_hits WHERE kind='recovery' AND s=? AND t=?",
        ).get(item.s, item.t);
        if (!row) throw Error("Thiếu dữ liệu biểu đồ");
        png = drawRecovery(
          JSON.parse(item.body),
          JSON.parse(row.chart).slice(-config.candles),
        );
      }
      await send(
        item.kind === "trade" ? JSON.parse(item.body) : message(item),
        png,
        item.kind === "trade" ? route : config,
      );
      sql("DELETE FROM notify_queue WHERE id=?").run(item.id);
    } catch (e) {
      error = e.message;
      const wait = e.retry
        ? e.retry * 1000
        : 5000 * 2 ** Math.min(item.tries, 6);
      if (e.retry) next = Date.now() + wait;
      sql(
        "UPDATE notify_queue SET tg=?,tries=tries+1,due=? WHERE id=? AND tg=1",
      ).run(!e.retry && item.tries >= 5 ? -1 : 1, Date.now() + wait, item.id);
    } finally {
      busy = false;
      next = Math.max(next, Date.now() + 1100);
    }
  }
  function trade(id, s, status, payload) {
    if (!trading.destination(config)) return;
    sql(
      "INSERT OR IGNORE INTO notify_queue(kind,t,s,frame,body,web,tg) VALUES('trade',?,?,?,?,0,1)",
    ).run(Date.now(), s, id + "-" + status, JSON.stringify(payload));
  }
  async function bot(input) {
    if (input.op === "tradeBotSave") return trading.save(input);
    if (input.op === "tradeBotTest") {
      const dest = trading.destination(config);
      if (!dest || !trading.view().configured)
        throw Error("Lưu bot Trading riêng trước.");
      await send(
        { text: "✅ Future · Trading · Kết nối thành công" },
        null,
        dest,
      );
    }
    return trading.view();
  }
  return {
    view,
    configure,
    tick,
    test,
    trade,
    bot,
    tradeReady: () => !!trading.destination(config),
  };
}
