import WebSocket from "ws";
import { Book } from "../../modules/orderbook/book.js";

import { binanceJson } from "./rest.js";
let markets,
  until = 0,
  pending,
  next = 0;
export async function request(path) {
  return binanceJson("fapi/v1/" + path, AbortSignal.timeout(12000), (r) => {
    if (Number(r.headers.get("x-mbx-used-weight-1m")) >= 2000)
      next = Math.max(next, Date.now() + 61000 - (Date.now() % 60000));
    if (!r.ok) {
      if ([418, 429].includes(r.status))
        next = Math.max(
          next,
          Date.now() + 1000 * (+r.headers.get("retry-after") || 120),
        );
      return [418, 429].includes(r.status) ? next - Date.now() : 0;
    }
  });
}
export async function validate(s) {
  if (Date.now() > until) {
    pending ??= request("exchangeInfo")
      .then((d) => {
        markets = new Set(
          d.symbols
            .filter(
              (i) =>
                i.status === "TRADING" &&
                i.contractType === "PERPETUAL" &&
                i.quoteAsset === "USDT",
            )
            .map((i) => i.symbol),
        );
        until = Date.now() + 300000;
      })
      .finally(() => (pending = null));
    await pending;
  }
  if (!markets.has(s))
    throw Error("Không tìm thấy " + s + " trên Binance Futures");
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function snapshot(s, alive) {
  while (next > Date.now() && alive())
    await wait(Math.min(1000, next - Date.now()));
  if (!alive()) throw Error("Đã dừng");
  next = Date.now() + 750;
  return request("depth?symbol=" + encodeURIComponent(s) + "&limit=1000");
}
export function watch(
  s,
  send,
  endpoint = "wss://fstream.binance.com/public/ws/",
  getSnapshot = snapshot,
) {
  let stopped = false,
    ws,
    timer,
    attempt = 0;
  let fallback = false;
  async function recover() {
    if (fallback || stopped) return;
    fallback = true;
    try {
      const data = await getSnapshot(s, () => !stopped && attempt > 0);
      if (!stopped && attempt > 0)
        send(
          new Book(data).read(),
          "REST · " +
            new Date().toLocaleTimeString("vi-VN", {
              timeZone: "Asia/Ho_Chi_Minh",
            }),
        );
    } catch (e) {
      if (!stopped && attempt > 0) send(null, "Ngoại tuyến");
    } finally {
      fallback = false;
    }
  }
  function connect() {
    const sock = (ws = new WebSocket(
      endpoint + encodeURIComponent(s.toLowerCase()) + "@depth@100ms",
      { handshakeTimeout: 9000 },
    ));
    let book,
      queue = [],
      last = Date.now(),
      dirty = false,
      failed = false;
    const alive = () => !stopped && !failed && ws === sock;
    function fail(e) {
      if (!alive()) return;
      failed = true;
      clearInterval(check);
      sock.terminate();
      console.warn(s, e.message);
      send(null, "Đang kết nối lại");
      timer = setTimeout(
        connect,
        Math.min(60000, 2000 * 2 ** Math.min(5, attempt++)) +
          Math.random() * 500,
      );
      recover();
    }
    const check = setInterval(() => {
      if (Date.now() - last > 30000) return fail(Error("Không nhận dữ liệu"));
      if (dirty && book?.ready) {
        try {
          send(book.read(), "Live");
          dirty = false;
          attempt = 0;
        } catch (e) {
          fail(e);
        }
      }
    }, 100);
    sock.on("error", fail);
    sock.on("close", () => fail(Error("WS đóng")));
    sock.on("message", (raw) => {
      if (!alive()) return;
      try {
        const e = JSON.parse(raw);
        if (e.s !== s || e.e !== "depthUpdate") return;
        last = Date.now();
        if (!book) {
          queue.push(e);
          if (queue.length > 1800) fail(Error("Chờ quá lâu"));
          return;
        }
        book.update(e);
        dirty = true;
      } catch (e) {
        fail(e);
      }
    });
    sock.on("open", async () => {
      try {
        const data = await getSnapshot(s, alive);
        if (!alive()) return;
        book = new Book(data);
        for (let e of queue) book.update(e);
        queue = [];
        dirty = true;
      } catch (e) {
        fail(e);
      }
    });
    sock.cleanup = () => {
      clearInterval(check);
      sock.terminate();
    };
  }
  connect();
  return () => {
    stopped = true;
    clearTimeout(timer);
    ws.cleanup();
  };
}
// Market-wide snapshots yield to the foreground cards and share their cooldown.
export async function marketSnapshot(s) {
  if (Date.now() < next) return null;
  next = Date.now() + 750;
  return request("depth?symbol=" + encodeURIComponent(s) + "&limit=1000");
}
