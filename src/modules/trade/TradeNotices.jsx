import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";

function Notice({ kind, title, message, delay = 0 }) {
  const [visible, set] = useState(!delay);
  useEffect(() => {
    const start = setTimeout(() => set(true), delay);
    const ms = { ok: 3000, info: 5000, warn: 8000 }[kind];
    const stop = ms && setTimeout(() => set(false), delay + ms);
    return () => {
      clearTimeout(start);
      clearTimeout(stop);
    };
  }, []);
  if (!visible) return null;
  return (
    <div
      className={"trade-notice " + kind}
      role={kind === "critical" ? "alert" : "status"}
    >
      <button
        type="button"
        aria-label="Đóng thông báo"
        onClick={() => set(false)}
      >
        ×
      </button>
      <b>{title}</b>
      <div>{message}</div>
    </div>
  );
}
export function TradeNotices({ ledger: l, chartError, symbol, tab }) {
  const items = [];
  const add = (kind, title, message, delay = 0, id = "") =>
    items.push(
      <Notice
        key={title + message + id}
        {...{ kind, title, message, delay }}
      />,
    );
  const limited = [l.error, chartError, l.info].some((x) =>
    x?.includes("-1003"),
  );
  if (limited)
    add(
      "warn",
      "Binance · Giới hạn yêu cầu (-1003)",
      (symbol ? "Đang giữ " + symbol + ". " : "") +
        "Chờ đồng bộ lại trước khi gửi lệnh.",
    );
  if (l.error && !l.error.includes("-1003"))
    add("critical", "Chưa đồng bộ tài khoản", l.error);
  if (chartError && !chartError.includes("-1003"))
    add("warn", symbol + " · Chưa cập nhật giá", chartError);
  if (l.info && (!limited || !l.info.includes("-1003")))
    add(
      l.success ? "ok" : "critical",
      l.success ? "Thành công" : "Kiểm tra thao tác trên Binance",
      l.info,
      0,
      l.noticeId,
    );
  if (l.ready && l.warning && !l.info?.includes(l.warning))
    add("critical", "Kiểm tra lệnh trên Binance", l.warning);
  if (tab >= 2 && l.ready && !l.historyReady)
    add(
      "info",
      "Lịch sử giao dịch",
      l.historyFailed
        ? (l.historyError || "Thiếu dữ liệu.") + " Đang tự thử lại."
        : "Đang tải lịch sử từ Binance.",
      l.historyFailed ? 0 : 12000,
    );
  if (l.ready && l.rows.some((p) => p.status < 2 && !l.quotes[p.symbol]))
    add("warn", "Dữ liệu giá", "Đang chờ giá Binance cho một số lệnh.");
  if (l.otherCount > 0)
    add(
      "info",
      "Tài khoản",
      `Tổng tài khoản bao gồm ${l.otherCount} vị thế hoặc lệnh ngoài USDT. Bảng chỉ hiển thị hợp đồng USDT.`,
    );
  return createPortal(
    <div className="trade-notices">{items}</div>,
    document.body,
  );
}
