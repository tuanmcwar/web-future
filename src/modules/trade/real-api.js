import { createHmac } from "node:crypto";
// Requests from the chart, account and notifications share the outbound IP.
const limits = new Map();
export function exchange({ key, secret }, mode, send = fetch) {
  const origin =
    mode === "REAL"
      ? "https://fapi.binance.com"
      : mode === "DEMO"
        ? "https://demo-fapi.binance.com"
        : null;
  if (!origin) throw Error("Thiếu môi trường Binance.");
  const limit = (send === fetch && limits.get(mode)) || {
    resume: 0,
    strikes: 0,
  };
  if (send === fetch) limits.set(mode, limit);
  const limited = () =>
    Object.assign(
      Error(
        "Binance " +
          mode +
          " -1003 · Đã đạt giới hạn yêu cầu. Tạm dừng đồng bộ.",
      ),
      { code: -1003 },
    );
  let offset,
    at = 0;
  async function call(path, params = {}, method = "GET", signed = true) {
    if (Date.now() < limit.resume) throw limited();
    const values = new URLSearchParams(params);
    const headers = {};
    if (path === "v1/listenKey") headers["X-MBX-APIKEY"] = key;
    if (signed) {
      if (!at || Math.abs(Date.now() - at) > 60000) {
        const start = Date.now();
        const clock = await call("v1/time", {}, "GET", false);
        const end = Date.now();
        if (!Number.isSafeInteger(clock.serverTime) || end - start > 2500)
          throw Error("Không đồng bộ được giờ Binance.");
        offset = clock.serverTime - Math.round((start + end) / 2);
        at = end;
      }
      values.set("recvWindow", "5000");
      values.set("timestamp", Date.now() + offset);
      values.set(
        "signature",
        createHmac("sha256", secret).update(values.toString()).digest("hex"),
      );
      headers["X-MBX-APIKEY"] = key;
    }
    let response, data;
    try {
      const body = ["POST", "PUT"].includes(method) ? values : undefined;
      response = await send(
        origin + "/fapi/" + path + (body ? "" : "?" + values),
        {
          method,
          body,
          headers,
          signal: AbortSignal.timeout(6500),
          redirect: "error",
        },
      );
      const text = await response.text();
      if ([418, 429].includes(response.status)) {
        try {
          data = JSON.parse(text);
        } catch {
          data = {};
        }
      } else
        data = JSON.parse(
          text.replace(
            /"(orderId|actualOrderId|algoId|id|tradeId|tranId)"\s*:\s*(\d{16,})/g,
            '"$1":"$2"',
          ),
        );
    } catch {
      throw Error(
        "Không rõ kết quả Binance. Kiểm tra trực tiếp Binance trước khi thao tác lại.",
      );
    }
    if (data?.code === -1003 || [418, 429].includes(response.status)) {
      const delay = Number(response.headers?.get?.("retry-after")) * 1000 || 0;
      const ban =
        Number(String(data?.msg).match(/until\s+(\d{13})/i)?.[1]) || 0;
      if (Date.now() >= limit.resume)
        limit.strikes =
          Date.now() - limit.resume < 300000
            ? Math.min(5, limit.strikes + 1)
            : 1;
      limit.resume = Math.max(
        limit.resume,
        ban,
        Date.now() + Math.max(delay, 30000 * 2 ** (limit.strikes - 1)),
      );
      throw limited();
    }
    if (!response.ok || !data || data.code < 0) {
      if (data?.code === -1021) at = 0;
      const code = Number.isInteger(data?.code) ? data.code : response.status;
      if (code === -5021)
        throw Object.assign(
          Error(
            "Binance -5021 · FOK không thể khớp toàn bộ ngay, lệnh đã bị từ chối.",
          ),
          { code },
        );
      if (code !== -2015)
        throw Object.assign(
          Error(
            "Binance " +
              mode +
              " " +
              code +
              " · Yêu cầu không thành công. Kiểm tra trạng thái trên Binance.",
          ),
          { code },
        );
      throw Object.assign(
        Error(
          "Binance " +
            mode +
            " " +
            code +
            " · Kiểm tra tài khoản, IP, quyền API và lệnh trên sàn.",
        ),
        { code },
      );
    }
    return data;
  }
  call.limited = () => Date.now() < limit.resume;
  return call;
}
export function quantize(value, step, nearest = false) {
  if (
    !(+step > 0 && value > 0 && Number.isFinite(value)) ||
    !Number.isSafeInteger(Math.floor(value / +step))
  )
    throw Error("Sai bước giá hoặc khối lượng.");
  const units = nearest
    ? Math.round(value / +step)
    : Math.floor(value / +step + 1e-9);
  const digits = (String(step).split(".")[1] || "").length;
  const s = (units * step).toFixed(digits);
  if (!(s > 0)) throw Error("Dưới bước tối thiểu Binance.");
  return s;
}
