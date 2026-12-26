import React, { useEffect, useState } from "react";
import Copy from "../../client/components/copy.jsx";

function timestamp(t) {
  return (
    new Date(t).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) +
    " VN"
  );
}

export function ServerIP({ userId }) {
  const key = "future:outbound-ip:" + userId;
  const [result, set] = useState(null);
  const [busy, lock] = useState(false);
  const [error, note] = useState("");
  const [refresh, request] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      lock(true);
      note("");
      try {
        const response = await fetch("/server-ip", {
          headers: { "X-Dashboard": "1" },
          signal: controller.signal,
          cache: "no-store",
        });
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok || !data.ip) throw Error();
        let previous;
        try {
          previous = sessionStorage.getItem(key);
          sessionStorage.setItem(key, data.ip);
        } catch {}
        set({ ...data, previous: previous !== data.ip ? previous : null });
      } catch {
        if (!controller.signal.aborted)
          note("Chưa xác minh được IP máy chủ. Hãy thử lại.");
      } finally {
        if (!controller.signal.aborted) lock(false);
      }
    }
    load();
    return () => controller.abort();
  }, [key, refresh]);
  return (
    <section className="auth-box server-ip" aria-labelledby="server-ip-title">
      <div className="row">
        <h2 id="server-ip-title">IP máy chủ</h2>
        <button
          className="auth-primary"
          type="button"
          disabled={busy}
          onClick={() => request((n) => n + 1)}
        >
          {busy ? "Đang kiểm tra…" : "Kiểm tra IP"}
        </button>
      </div>
      <div aria-live="polite">
        {result && (
          <div className="row device-line">
            <div className="server-address">
              <span>{error ? "IPv4 lần trước" : "IPv4 công khai"}</span>
              <strong>{result.ip}</strong>
              {!error && <Copy key={result.ip} s={result.ip} />}
            </div>
            <span>Cập nhật · {timestamp(result.checkedAt)}</span>
          </div>
        )}
        {error ? (
          <p role="alert">{error}</p>
        ) : (
          result?.previous && (
            <p className="auth-warning">
              IP đã thay đổi. Lần trước · {result.previous}
            </p>
          )
        )}
      </div>
      <p>
        Đây là IP kết nối ra ngoài mà ipify ghi nhận. IP có thể thay đổi hoặc
        khác IP Binance nhận được.
      </p>
    </section>
  );
}
