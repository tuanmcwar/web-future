import test from "node:test";
import assert from "node:assert/strict";
import { WebSocketServer } from "ws";
import { once } from "node:events";
import { watch } from "../src/exchanges/binance/feed.js";

test(
  "WebSocket nội bộ: gói đến trước REST, thay đổi khối lượng, khớp U/u và pu",
  { timeout: 5000 },
  async (t) => {
    const server = new WebSocketServer({ host: "127.0.0.1", port: 0 });
    await once(server, "listening");
    let stop, socket;
    t.after(() => {
      stop?.();
      server.close();
    });
    const push = (u, p) =>
      socket.send(
        JSON.stringify({
          e: "depthUpdate",
          s: "BMTUSDT",
          U: u - 1,
          u,
          pu: u - 1,
          b: [[99, p]],
          a: [],
        }),
      );
    server.on("connection", (ws, req) => {
      socket = ws;
      assert.equal(req.url, "/bmtusdt@depth@100ms");
      push(11, 3);
    });
    const totals = [];
    await new Promise((resolve, reject) => {
      stop = watch(
        "BMTUSDT",
        (d, status) => {
          if (!d || status !== "Live") return reject(Error(status));
          totals.push(d.buy.total);
          if (totals.length === 1) push(12, 4);
          else resolve();
        },
        "ws://127.0.0.1:" + server.address().port + "/",
        async () => {
          await new Promise((r) => setTimeout(r, 65));
          return { lastUpdateId: 10, bids: [[99, 2]], asks: [[101, 1]] };
        },
      );
    });
    assert.deepEqual(totals, [297, 396]);
  },
);
