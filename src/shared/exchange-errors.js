export const exchangeMessages = Object.freeze({
  UNLISTED: "Chưa niêm yết",
  TIMEOUT: "Quá thời gian phản hồi",
  RATE_LIMIT: "Giới hạn API",
  FORBIDDEN: "Truy cập bị từ chối",
  NETWORK: "Mất kết nối",
  INCOMPLETE: "Không đủ dữ liệu",
  FORMAT: "Sai định dạng dữ liệu",
  SERVICE: "Sàn tạm thời không phản hồi",
  API: "Lỗi API",
});
export const sourceLabels = {
  ticker: "Giá và Volume 24h",
  bars: "Nến 15m",
  funding: "Funding",
  interval: "Kỳ Funding",
};
export function statusFor(row, h) {
  const issues = row.issues || {};
  const errors = Object.keys(sourceLabels)
    .filter((key) => issues[key])
    .map((key) => [key, issues[key]]);
  if (errors.length) {
    const priority = errors[0][1];
    const detail = errors
      .map(([key, { code, http, apiCode }]) => {
        const meta = [http >= 400 ? "HTTP " + http : null, apiCode]
          .filter(Boolean)
          .join(" · ");
        return (
          sourceLabels[key] +
          " — " +
          exchangeMessages[code] +
          (meta ? " (" + meta + ")" : "")
        );
      })
      .join("\n");
    return { label: exchangeMessages[priority.code], detail };
  }
  const [v, prior] = row.windows?.[h] || [];
  if (v == null || prior == null)
    return {
      label: exchangeMessages.INCOMPLETE,
      detail: "Thiếu nến 15m trong kỳ này hoặc kỳ trước.",
    };
  return null;
}
