import { useEffect, useState } from "react";
import { M, read } from "./display.js";
export function useChartData(hit, live, linked = false) {
  const [data, set] = useState([]),
    [err, error] = useState("");
  useEffect(() => {
    let active = true,
      timer;
    const q = new URLSearchParams({
      kind: hit.kind,
      s: hit.s,
      t: hit.t,
      source: hit.frame || "15m",
      live: live ? 1 : 0,
    });
    let socket,
      reconnect,
      lastPush = 0,
      loaded = 0,
      closeTime = 0;
    // Only provisional points are updated from streams. Closed points come from REST.
    function connect() {
      if (!active || !live) return;
      const name = encodeURIComponent(hit.s.toLowerCase());
      socket = new WebSocket(
        "wss://fstream.binance.com/market/stream?streams=" +
          name +
          "@kline_15m/" +
          name +
          "@markPrice@1s",
      );
      let future, index;
      socket.onmessage = (e) => {
        if (!active) return;
        const v = JSON.parse(e.data).data;
        if (v?.s !== hit.s) return;
        if (v.e === "markPriceUpdate" && +v.i > 0)
          index = { p: +v.i, t: Math.floor(v.E / M) * M + M, at: Date.now() };
        if (v.e === "kline" && !v.k.x && +v.k.c > 0)
          future = { p: +v.k.c, t: +v.k.t + M, at: Date.now() };
        if (
          !future ||
          !index ||
          future.t !== index.t ||
          future.t !== closeTime ||
          Date.now() - Math.min(future.at, index.at) > 4000
        )
          return;
        const f = future.p,
          i = index.p,
          t = future.t;
        lastPush = Date.now();
        set((old) =>
          old.at(-1)?.t === t
            ? [...old.slice(0, -1), { t, f, i, b: ((f - i) * 100) / i }]
            : old,
        );
        error("");
      };
      socket.onclose = () => {
        if (active) reconnect = setTimeout(connect, 10000);
      };
    }
    connect();
    async function load() {
      if (
        live &&
        Date.now() - lastPush < 3000 &&
        Date.now() < closeTime &&
        Date.now() - loaded < 60000
      ) {
        timer = setTimeout(load, 1000);
        return;
      }
      try {
        const d = await read(
          (linked && !["recovery", "pump"].includes(hit.kind)
            ? "/linked-basis?"
            : "/basis-chart?") + q,
        );
        loaded = Date.now();
        closeTime = d.at(-1)?.t;
        if (active) {
          set(d);
          error("");
        }
      } catch (e) {
        if (active) error(e.message);
      }
      if (active && live) timer = setTimeout(load, 2000);
    }
    load();
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(reconnect);
      socket?.close();
    };
  }, [hit, live, linked]);
  return { data, err };
}
