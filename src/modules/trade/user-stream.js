import WebSocket from "ws";

// One private stream per active account. Never send the listen key to the browser.
// Events invalidate the shared snapshot. REST remains authoritative before writes.
export function userStream(call, mode, changed, Socket = WebSocket) {
  let socket,
    idle,
    renew,
    watchdog,
    next = 0,
    pending = false,
    failures = 0;
  function stop() {
    clearTimeout(idle);
    clearInterval(renew);
    clearTimeout(watchdog);
    const old = socket;
    socket = null;
    old?.terminate();
  }
  function failed() {
    stop();
    next = Date.now() + Math.min(300000, 15000 * 2 ** Math.min(5, failures++));
  }
  async function start() {
    pending = true;
    try {
      const { listenKey } = await call("v1/listenKey", {}, "POST", false);
      if (!idle || !/^[\w-]{16,512}$/.test(listenKey)) throw Error();
      const host =
        mode === "REAL" ? "fstream.binance.com" : "fstream.binancefuture.com";
      const ws = (socket = new Socket(
        "wss://" + host + "/private/ws/" + listenKey,
        { handshakeTimeout: 8000 },
      ));
      const guard =
        (fn) =>
        (...args) => {
          if (socket === ws) fn(...args);
        };
      const ping = guard(() => {
        clearTimeout(watchdog);
        watchdog = setTimeout(guard(failed), 240000).unref();
      });
      ws.on("error", guard(failed));
      ws.on("close", guard(failed));
      ws.on("ping", ping);
      ws.on(
        "open",
        guard(() => {
          failures = 0;
          ping();
          renew = setInterval(
            () => call("v1/listenKey", {}, "PUT", false).catch(guard(failed)),
            30 * 60000,
          ).unref();
        }),
      );
      ws.on(
        "message",
        guard((raw) => {
          ping();
          let event;
          try {
            event = JSON.parse(raw).e;
          } catch {
            return;
          }
          if (event === "listenKeyExpired") return failed();
          if (event) changed(event);
        }),
      );
    } catch {
      failed();
    } finally {
      pending = false;
    }
  }
  return {
    touch() {
      clearTimeout(idle);
      idle = setTimeout(() => {
        idle = null;
        stop();
      }, 90000).unref();
      if (!socket && !pending && Date.now() >= next) void start();
      return socket?.readyState === 1;
    },
    stop() {
      stop();
      idle = null;
    },
  };
}
