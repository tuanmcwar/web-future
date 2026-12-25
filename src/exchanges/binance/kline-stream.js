import WebSocket from "ws";

// Each batch reconnects independently. Only count a stream as live after receiving data.
export function subscribe(
  symbols,
  frame,
  onClose,
  base = "wss://fstream.binance.com/market/stream?streams=",
) {
  const batches = [];
  for (let i = 0; i < symbols.length; i += 100) {
    const names = symbols.slice(i, i + 100);
    const url =
      base +
      names
        .map((s) => encodeURIComponent(s.toLowerCase()) + "@kline_" + frame)
        .join("/");
    const state = { count: 0 };
    batches.push(state);
    let stopped = false,
      socket,
      attempt = 0,
      timer,
      last;
    function connect() {
      if (stopped) return;
      const ws = (socket = new WebSocket(url, {
        handshakeTimeout: 10000,
        perMessageDeflate: false,
      }));
      last = Date.now();
      ws.on("error", () => ws.terminate());
      ws.on("close", () => {
        state.count = 0;
        if (!stopped)
          timer = setTimeout(
            connect,
            Math.min(60000, 1000 * 2 ** Math.min(attempt++, 6)) +
              Math.random() * 500,
          );
      });
      ws.on("message", (raw) => {
        if (stopped) return;
        let data;
        try {
          data = JSON.parse(raw).data;
        } catch {
          return;
        }
        if (data?.e !== "kline" || data.k?.i !== frame) return;
        last = Date.now();
        attempt = 0;
        state.count = names.length;
        if (data.k.x === true) onClose(data.s, data.k);
      });
    }
    const watchdog = setInterval(() => {
      if (socket?.readyState === 1 && Date.now() - last > 45000)
        socket.terminate();
    }, 5000);
    state.stop = () => {
      stopped = true;
      clearInterval(watchdog);
      clearTimeout(timer);
      socket?.terminate();
    };
    connect();
  }
  return {
    connected: () => batches.reduce((n, b) => n + b.count, 0),
    stop: () => batches.forEach((b) => b.stop()),
  };
}
