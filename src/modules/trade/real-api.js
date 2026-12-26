import { createHmac } from "node:crypto";
export function exchange({ key, secret }, mode, send = fetch) {
  const origin =
    mode === "REAL"
      ? "https://fapi.binance.com"
      : mode === "DEMO"
        ? "https://demo-fapi.binance.com"
        : null;
  if (!origin) throw Error("Thiếu môi trường Binance.");
  let offset,
    at = 0;
  async function call(path, params = {}, method = "GET", signed = true) {
    const values = new URLSearchParams(params);
    const headers = {};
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
      const body = method === "POST" ? values : undefined;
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
    if (!response.ok || !data || data.code < 0) {
      if (data?.code === -1021) at = 0;
      const code = Number.isInteger(data?.code) ? data.code : response.status;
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
