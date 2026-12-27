import { useRef, useEffect, useState } from "react";
export function useTrading() {
  const [s, set] = useState({ rows: [], quotes: {} }),
    [error, note] = useState(""),
    [busy, lock] = useState(false),
    [info, report] = useState("");
  const writing = useRef(false),
    seq = useRef(0);
  async function api(action, body = {}) {
    const r = await fetch("/action", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Dashboard": "1" },
      body: JSON.stringify({ ...body, op: "trading", action }),
      signal: AbortSignal.timeout(65000),
    });
    const data = await r.json();
    if (!r.ok) throw Error(data.error || "Kiểm tra trạng thái trên Binance.");
    return data;
  }
  async function poll() {
    const n = ++seq.current;
    try {
      const result = await api("book");
      if (seq.current === n) {
        set(result);
        note("");
      }
    } catch (e) {
      if (seq.current === n) {
        note(e.message);
        set({ rows: [], quotes: {} });
      }
    }
  }
  useEffect(() => {
    poll();
    const timer = setInterval(() => {
      if (!writing.current && !document.hidden) poll();
    }, 6000);
    return () => {
      seq.current++;
      clearInterval(timer);
    };
  }, []);
  async function act(action, body = {}) {
    if (writing.current) return;
    if (
      action === "cancel" &&
      !confirm("Hủy lệnh " + s.mode + " " + body.id + " trên Binance?")
    )
      return;
    seq.current++;
    writing.current = true;
    lock(true);
    report("");
    try {
      await api(action, {
        ...body,
        mode: s.mode,
        revision: s.revision,
        nonce: s.nonce,
        confirm: s.mode,
      });
      if (s.mode === "DEMO") report("Binance DEMO đã xác nhận thao tác.");
      return { status: 0 };
    } catch (e) {
      report(e.message + " Kiểm tra Binance trước khi thử lại.");
    } finally {
      await poll();
      writing.current = false;
      lock(false);
    }
  }
  return {
    ...s,
    act,
    busy,
    ready: !!s.nonce && !error,
    error: [info, error, s.warning].filter(Boolean).join(" "),
  };
}
