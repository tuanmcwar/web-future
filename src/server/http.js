import { reportTags } from "../modules/orderbook/history-tags.js";
import { fundingReader } from "./chart-funding.js";
import {
  latestHit,
  chartSignals,
  bookContext,
} from "../modules/alerts/latest.js";
import { outboundIP } from "../modules/account/outbound-ip.js";
import { tradingDesk } from "../modules/trade/real.js";
import { exchange } from "../modules/trade/real-api.js";
import { market } from "../modules/trade/market.js";
import { candles } from "../modules/alerts/candles.js";
import { multiVolume } from "../modules/volume/volume.js";
import { analytics } from "../modules/analytics/analytics.js";
import { createServer } from "node:http";
import { access } from "../modules/account/access.js";
import { readFileSync } from "node:fs";
import { symbolOf } from "../shared/market.js";
import { validate } from "../exchanges/binance/feed.js";
import {
  store,
  auth,
  search,
  basisRatios,
  basisApp,
  depth,
  ob,
  alerts,
  checkAlerts,
  priceView,
  pumpQueue,
  bookCards,
  clients,
  active,
  emit,
  notices,
  inbox,
  depthView,
  sync,
  checkStreams,
} from "./runtime.js";

async function readPayload(req) {
  const chunks = [];
  let n = 0;
  for await (const chunk of req) {
    n += chunk.length;
    if (n > 8192) throw Error("Yêu cầu quá dài");
    chunks.push(chunk);
  }
  try {
    const obj = JSON.parse(Buffer.concat(chunks).toString());
    if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj;
  } catch {}
  throw Error("Dữ liệu không hợp lệ");
}

const funding = fundingReader();
const desk = tradingDesk(store, auth.options, process.env, exchange, notices);
setInterval(() => {
  if (!store.healthy || store.healthy())
    desk.tick().catch(() => console.warn("Chưa kiểm tra được khớp TP/SL."));
}, 5000).unref();
const serverIP = outboundIP();
const assets = {
  "/credits": ["credits.html", "text/html"],
  "/": ["index.html", "text/html"],
  "/ui.js": ["ui.js", "text/javascript"],
  "/ui.css": ["ui.css", "text/css"],
};
const server = createServer(async (req, res) => {
  const reply = async (o, status = 200) => {
    if (store.flush && req.method === "POST" && status === 200) {
      try {
        await store.flush();
      } catch {
        res.removeHeader("Set-Cookie");
        status = 503;
        o = {
          error: "Turso chưa xác nhận lưu. Hãy tải lại khi kết nối phục hồi.",
        };
      }
    }
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(o));
  };
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Frame-Options", "DENY");
  try {
    const { pathname: path, searchParams: q } = new URL(
      req.url,
      "http://localhost",
    );
    if (Object.hasOwn(assets, path)) {
      const [file, type] = assets[path];
      const body = readFileSync("public/" + file);
      res.writeHead(200, { "Content-Type": type + "; charset=utf-8" });
      return res.end(body);
    }
    if (store.healthy && !store.healthy())
      return reply({ error: "Tạm mất kết nối Turso." }, 503);
    if (path === "/health") return reply({ ok: true });
    const ctx = access(req);
    if (!ctx)
      return reply(
        { error: "Truy cập qua localhost hoặc địa chỉ HTTPS đã cấu hình." },
        403,
      );
    if (path === "/auth") {
      if (req.method !== "POST" || req.headers["x-dashboard"] !== "1")
        return reply({}, 403);
      const data = await auth.handle(req, res, ctx, await readPayload(req));
      checkStreams();
      return reply(data);
    }
    const session = auth.lookup(req, ctx, true);
    if (!session) return reply({ error: "Vui lòng đăng nhập lại." }, 401);
    const valid = () => auth.lookup(req, ctx)?.id === session.id;
    if (path === "/server-ip" && req.method === "GET") {
      if (!auth.isAdmin(session) || req.headers["x-dashboard"] !== "1")
        return reply({}, 403);
      try {
        const result = await serverIP();
        if (!valid()) return reply({}, 401);
        return reply(result);
      } catch {
        return reply({ error: "Chưa xác minh được IP máy chủ." }, 502);
      }
    }
    if (path === "/chart-funding" && req.method === "GET") {
      const s = symbolOf(q.get("s") || "");
      try {
        return reply(await funding(s, q.get("mode") || "REAL"));
      } catch {
        return reply({ error: "Funding chưa cập nhật" }, 503);
      }
    }
    if (path === "/trade-market" && req.method === "GET") {
      const s = symbolOf(q.get("s") || "");
      const now = Date.now(),
        selected = Number(q.get("at")) || now;
      if (selected > now + 5000 || selected < now - 86400000)
        throw Error("Chọn lại coin để lấy giá M15.");
      const mode = q.get("mode");
      const call = exchange({}, mode);
      return reply(
        await market(
          s,
          q.get("frame"),
          Math.min(now, selected),
          q.get("tick") === "1" ? 2 : 300,
          (path) =>
            call(
              "v1/klines",
              Object.fromEntries(new URLSearchParams(path.split("?")[1])),
              "GET",
              false,
            ),
        ),
      );
    }
    if (path === "/volume" && req.method === "GET") {
      const coin = q.get("coin") || "";
      if (!/^[A-Z0-9]{1,20}$/.test(coin)) return reply({}, 400);
      return reply(await multiVolume(coin));
    }
    if (path === "/book-context" && req.method === "GET") {
      const item = bookContext(store.db, symbolOf(q.get("s")));
      return item ? reply(item) : reply({ error: "Coin đã hết hạn." }, 404);
    }
    if (path === "/chart-signals" && req.method === "GET") {
      const s = symbolOf(q.get("s"));
      const rows = chartSignals(store.db, s);
      if (q.get("pump") === "1") {
        for (const row of rows) {
          if (
            row.kind === "price" &&
            (!q.has("at") || row.t === Number(q.get("at")))
          )
            pumpQueue.add({ ...row, s });
        }
      }
      return reply(rows);
    }
    if (path === "/latest-hit" && req.method === "GET") {
      const row = latestHit(store.db, symbolOf(q.get("s")), q.get("tag"));
      return row
        ? reply(row)
        : reply(
            { error: "Chưa có tín hiệu tương ứng trong 7 ngày gần nhất." },
            404,
          );
    }
    if (path === "/inbox" && req.method === "GET") return reply(inbox.view(q));
    if (path === "/ob-alerts" && req.method === "GET")
      return reply(depthView(q.get("page"), true));
    if (path === "/depth-alerts" && req.method === "GET")
      return reply(depthView(q.get("page")));
    if (path === "/alerts" && req.method === "GET")
      return reply(priceView(q.get("page")));
    if (path === "/basis")
      return reply(basisApp.view(q.get("kind"), q.get("page")));
    if (
      ["/price-chart", "/basis-ratios", "/linked-basis"].includes(path) &&
      req.method === "GET"
    ) {
      const s = q.get("s"),
        t = Number(q.get("t")),
        kind = q.get("kind") || "price";
      const live = q.get("live") === "1";
      const exists =
        kind === "book"
          ? live &&
            path !== "/basis-ratios" &&
            store.db
              .prepare("SELECT 1 FROM coins WHERE s=? AND expires>?")
              .get(s, Date.now())
          : kind === "depth"
            ? store.db
                .prepare("SELECT 1 FROM depth_hits WHERE s=? AND t=?")
                .get(s, t)
            : kind === "ob"
              ? store.db
                  .prepare(
                    "SELECT 1 FROM ob_hits WHERE s=? AND t=? UNION ALL SELECT 1 FROM ob_pause WHERE s=? AND t=?",
                  )
                  .get(s, t, s, t)
              : kind === "price"
                ? store.db
                    .prepare(
                      "SELECT 1 FROM price_hits WHERE frame=? AND t=? AND s=?",
                    )
                    .get(q.get("source"), t, s)
                : store.db
                    .prepare(
                      "SELECT 1 FROM basis_hits WHERE kind=? AND t=? AND s=?",
                    )
                    .get(kind, t, s);
      if (!exists) return reply({ error: "Không tìm thấy tín hiệu." }, 404);
      if (path === "/linked-basis")
        return reply(await basisApp.linked(s, t, live));
      if (path === "/price-chart") {
        const page = {
          before: q.has("before") ? Number(q.get("before")) : null,
          limit: Number(q.get("limit") ?? 300),
        };
        return reply(
          await candles(
            s,
            q.get("frame"),
            kind === "book" ? Math.floor(Date.now() / 60000) * 60000 : t,
            q.get("live") === "1",
            undefined,
            Date.now(),
            page,
          ),
        );
      }
      const abort = new AbortController();
      res.once("close", () => abort.abort());
      try {
        return reply(await basisRatios(s, q.get("frame"), t, abort.signal));
      } catch (e) {
        if (!abort.signal.aborted) throw e;
        return;
      }
    }
    if (path === "/basis-chart")
      return reply(
        await basisApp.chart(
          q.get("kind"),
          q.get("s"),
          Number(q.get("t")),
          q.get("live") === "1",
        ),
      );

    if (path === "/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "X-Accel-Buffering": "no",
      });
      res.valid = valid;
      clients.add(res);
      res.on("close", () => clients.delete(res));
      emit({ coins: bookCards(), now: Date.now(), reset: true }, [res]);
      for (let { s, status, data } of active.values())
        emit({ s, status, data }, [res]);
      return;
    }
    if (path === "/search" && req.method === "GET")
      return reply(search.status());
    if (path === "/analytics") {
      const s = symbolOf(q.get("s"));
      if (
        !(
          q.get("kind") === "ratio" &&
          search.status().result?.rows.some((x) => x.s === s)
        ) &&
        (!active.has(s) || active.get(s).expires <= Date.now())
      )
        return reply({ error: "Coin đã hết hạn hoặc chưa theo dõi" }, 404);
      const historical = q.get("saved") === "1";
      const saved = search.status().result;
      if (historical && (!saved || !saved.rows.some((x) => x.s === s)))
        return reply({ error: "Kết quả đã đổi, vui lòng tải lại" }, 404);
      const result = historical
        ? await analytics(s, "ratio", saved.filter.frame, saved.filter.target)
        : await analytics(s, q.get("kind"), q.get("interval"));
      if (!historical && !active.has(s))
        return reply({ error: "Coin đã bị xóa" }, 404);
      return reply(result);
    }
    if (path === "/history") {
      const s = symbolOf(q.get("s"));
      const page = store.history(s, q.get("page"), Number(q.get("signal")));
      return reply({ ...page, rows: reportTags(store.db, s, page.rows) });
    }
    if (
      path !== "/action" ||
      req.method !== "POST" ||
      req.headers["x-dashboard"] !== "1"
    )
      return reply({}, 404);
    const input = await readPayload(req);
    if (!valid()) return reply({}, 401);
    if (input.op === "inboxRead" || input.op === "inboxReadAll")
      return reply(inbox.mark(input));
    if (["tradeBotView", "tradeBotSave", "tradeBotTest"].includes(input.op)) {
      if (!auth.isAdmin(session))
        return reply({ error: "Chỉ Admin được cấu hình bot." }, 403);
      if (input.op === "tradeBotSave")
        await auth.confirmAdmin(req, input.password);
      if (!valid()) return reply({}, 401);
      return reply(await notices.bot(input));
    }
    if (input.op === "trading") {
      if (!auth.isAdmin(session) || session.automatic)
        return reply({ error: "Cần đăng nhập Admin." }, 403);
      if (["save", "check", "remove"].includes(input.action))
        await auth.confirmAdmin(req, input.password);
      return reply(await desk(input, valid));
    }
    if (input.op === "saveOptions")
      return reply(auth.options.update(input.patch, input.seed === true));
    if (["noticeView", "noticeSave", "noticeTest"].includes(input.op)) {
      if (!auth.isAdmin(session))
        return reply({ error: "Chỉ Admin được cấu hình thông báo." }, 403);
      if (input.op === "noticeSave") notices.configure(input.rule);
      if (input.op === "noticeTest") await notices.test();
      return reply(notices.view());
    }
    if (input.op === "basisSettings") {
      basisApp.configure(input.kind, input.rule);
      return reply(basisApp.view(input.kind));
    }
    if (input.op === "obSettings") {
      ob.configure(input.rule);
      return reply(depthView(0, true));
    }
    if (input.op === "obPause") {
      ob.pause(symbolOf(input.name), input.paused, input.at);
      emit({ coins: bookCards(), alerts: true });
      return reply(depthView(input.page, true));
    }
    if (input.op === "depthSettings") {
      depth.configure(input.rule);

      return reply(depthView());
    }
    if (input.op === "priceSettings") {
      alerts.configure(input.rule);
      checkAlerts();
      return reply(priceView());
    }
    if (input.op === "search") return reply(search.start(input.filter));
    if (input.op === "stopSearch") return reply(search.stop());
    const { op, name, x, y } = input,
      s = symbolOf(name);
    if (op === "add") await validate(s);
    if (!valid()) return reply({}, 401);
    const t = Date.now();
    if (store.expire(t)) sync();
    if (
      ["move", "add"].includes(op) &&
      ![x, y].every((v) => Number.isFinite(v) && Math.abs(v) < 1e7)
    )
      throw Error("Vị trí không hợp lệ");
    if (op === "add") {
      if (active.has(s)) throw Error("Coin này đã có trên bảng");
      if (active.size >= 50) throw Error("Tối đa 50 coin cùng lúc");
      store.add(s, x, y, t);
    } else if (!active.has(s)) throw Error("Coin đã hết hạn hoặc bị xóa");
    else if (op === "link" || op === "unlink")
      store.group(s, input.group, op === "link", t);
    else if (op === "move") store.move(s, x, y);
    else if (op === "renew") store.renew(s, t);
    else if (op === "remove") store.remove(s);
    else throw Error("Thao tác không hợp lệ");
    sync();
    reply({ s });
  } catch (e) {
    console.warn(e.message);
    reply(
      {
        error:
          e.message === "fetch failed"
            ? "Không kết nối được Binance. Kiểm tra mạng."
            : e.message,
      },
      400,
    );
  }
});

export { server };
