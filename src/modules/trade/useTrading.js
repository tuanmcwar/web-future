import { useRef, useEffect, useState } from "react";
export function useTrading() {
  const [s, set] = useState({ rows: [], quotes: {} }),
    [error, note] = useState(""),
    [busy, lock] = useState(false),
    [feedback, report] = useState({}),
    [stale, markStale] = useState(false);
  const lastOK = useRef(0),
    polling = useRef(false);
  function notify(info, success = false) {
    report({ info, success, noticeId: Date.now() });
  }
  const writing = useRef(false),
    seq = useRef(0);
  async function api(action, body = {}) {
    const r = await fetch("/action", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Dashboard": "1" },
      body: JSON.stringify({ ...body, op: "trading", action }),
      signal: AbortSignal.timeout(65000),
    });
    if (r.status === 401 || r.status === 403)
      throw Object.assign(Error("Cần đăng nhập lại bằng tài khoản Admin."), {
        unauthorized: true,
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
        lastOK.current = Date.now();
        markStale(false);
        set(result);
        note("");
      }
    } catch (e) {
      if (seq.current === n) {
        if (e.unauthorized || e.message.includes("Chọn và lưu tài khoản"))
          set({ rows: [], quotes: {} });
        note(e.message);
        markStale(true);
      }
    }
  }
  useEffect(() => {
    async function refresh() {
      if (document.hidden || writing.current || polling.current) return;
      polling.current = true;
      try {
        await poll();
      } finally {
        polling.current = false;
      }
    }
    function freshness() {
      if (Date.now() - lastOK.current > 20000) markStale(true);
    }
    function visible() {
      freshness();
      refresh();
    }
    refresh();
    const timer = setInterval(() => {
      freshness();
      refresh();
    }, 6000);
    document.addEventListener("visibilitychange", visible);
    return () => {
      seq.current++;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  async function act(action, body = {}) {
    if (
      writing.current ||
      stale ||
      error ||
      !s.nonce ||
      Date.now() - lastOK.current > 20000
    ) {
      if (!writing.current) markStale(true);
      return;
    }
    if (
      action === "cancel" &&
      !confirm("Hủy lệnh " + s.mode + " " + body.id + " trên Binance?")
    )
      return;
    seq.current++;
    writing.current = true;
    lock(true);
    report({});
    try {
      const result = await api(action, {
        ...body,
        mode: s.mode,
        revision: s.revision,
        nonce: s.nonce,
        confirm: s.mode,
      });
      if (result.status === 1)
        notify(
          result.partial
            ? "Đã khớp một phần. Phần còn lại đang chờ GTC."
            : "Đã đặt Limit GTC. Xem trong Lệnh chờ.",
          true,
        );
      else if (s.mode === "DEMO")
        notify("Binance DEMO đã xác nhận thao tác.", true);
      return { status: result.status ?? 0 };
    } catch (e) {
      notify(e.message);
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
    ...feedback,
    notify,
    ready: !!s.nonce && !error && !stale,
    error: error || (stale && s.mode ? "Đang chờ dữ liệu tài khoản mới." : ""),
  };
}
