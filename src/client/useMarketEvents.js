import { useState, useRef, useEffect } from "react";
import { arrange } from "../modules/orderbook/layout.js";
export function useMarketEvents(setNodes) {
  const delta = useRef(0);
  const [now, setNow] = useState(Date.now());
  const [ticks, setTicks] = useState({}),
    [rev, setRev] = useState({}),
    [online, setOnline] = useState(false);
  useEffect(() => {
    const es = new EventSource("/events");
    es.addEventListener("expired", () => {
      es.close();
      window.dispatchEvent(new Event("session-ended"));
    });
    es.onerror = () => setOnline(false);
    es.onmessage = (e) => {
      const a = JSON.parse(e.data);
      if (a.inbox || a.notices || a.reset)
        window.dispatchEvent(new Event("inbox-change"));
      if (a.notices)
        window.dispatchEvent(
          new CustomEvent("notices", {
            detail: a.notices.map((i) => ({ ...i, display: a.display })),
          }),
        );
      if (a.alerts) window.dispatchEvent(new Event("alert-change"));
      if (a.now) {
        delta.current = a.now - Date.now();
        setNow(a.now);
      }
      if (a.reset) {
        setTicks({});
        setOnline(true);
        setRev(Object.fromEntries(a.coins.map((c) => [c.s, Date.now()])));
      }
      if (a.coins)
        setNodes((old) =>
          arrange(a.coins).map((c) => {
            const n = old.find((n) => n.id === c.s);
            return n?.dragging
              ? {
                  ...n,
                  data: { ...n.data, pausedHit: c.pausedHit, latest: c.latest },
                }
              : {
                  id: c.s,
                  type: "coin",
                  position: { x: c.x, y: c.y },
                  data: {
                    zone: c.zone,
                    boardWidth: c.boardWidth,
                    expires: c.expires,
                    tags: c.tags,
                    pausedHit: c.pausedHit,
                    latest: c.latest,
                  },
                };
          }),
        );
      if (a.s) setTicks((t) => ({ ...t, [a.s]: a }));
      if (a.history) {
        setRev((v) => ({ ...v, [a.history]: Date.now() }));
        setNodes((nodes) =>
          nodes.map((node) =>
            node.id === a.history
              ? { ...node, data: { ...node.data, latest: a.latest } }
              : node,
          ),
        );
      }
    };
    const t = setInterval(() => setNow(Date.now() + delta.current), 1000);
    return () => {
      es.close();
      clearInterval(t);
    };
  }, [setNodes]);
  return {
    ticks,
    rev,
    online,
    now,
    serverNow: () => Date.now() + delta.current,
  };
}
