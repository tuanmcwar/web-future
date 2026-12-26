import { useRef, useEffect, useState } from "react";
export function usePaper() {
  const [state, set] = useState({ rows: [], quotes: {} }),
    [busy, lock] = useState(false),
    [error, note] = useState(""),
    [offline, fail] = useState("");
  const writing = useRef(false),
    seq = useRef(0);
  async function request(payload) {
    const token = ++seq.current;
    const r = await fetch(payload ? "/action" : "/paper", {
      signal: AbortSignal.timeout(30000),
      ...(payload
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Dashboard": "1" },
            body: JSON.stringify({ ...payload, op: "paper" }),
          }
        : {}),
    });
    const json = await r.json();
    if (!r.ok) throw Error(json.error || "Không tải được sổ lệnh.");
    if (seq.current === token) {
      set(json);
      fail("");
    }
    return json.row;
  }
  useEffect(() => {
    let stopped = false,
      timer;
    async function poll() {
      if (!document.hidden && !writing.current) {
        try {
          await request();
        } catch (e) {
          if (!writing.current) fail(e.message);
        }
      }
      if (!stopped) timer = setTimeout(poll, 3000);
    }
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      seq.current++;
    };
  }, []);
  async function act(action, p) {
    if (writing.current) return;
    writing.current = true;
    lock(true);
    note("");
    try {
      return await request({ ...p, action });
    } catch (e) {
      note(e.message);
    } finally {
      writing.current = false;
      lock(false);
    }
  }
  return {
    ...state,
    act,
    busy,
    error: error || offline,
    ready: state.telegramReady !== undefined && !offline,
  };
}

export function useReal() {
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
      body: JSON.stringify({ ...body, op: "real", action }),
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
      !confirm("Hủy lệnh REAL " + body.id + " trên Binance?")
    )
      return;
    seq.current++;
    writing.current = true;
    lock(true);
    report("");
    try {
      await api(action, { ...body, nonce: s.nonce, confirm: "REAL" });
      report(
        action === "lock" ? "Đã khóa." : "Binance đã xác nhận thao tác REAL.",
      );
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
    real: true,
  };
}
