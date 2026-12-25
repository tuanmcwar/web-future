// A response can report a vendor error even when the HTTP status is 200.
// Return only recognized metadata to the browser. Never forward raw bodies.
const unlisted = {
  Binance: ["-1121"],
  Bybit: ["10029"],
  KuCoin: ["116403"],
  Gate: ["CONTRACT_NOT_FOUND"],
  OKX: ["51001"],
};
const limited = {
  Binance: ["-1003"],
  Bybit: ["10006"],
  KuCoin: ["429000"],
  Gate: ["TOO_MANY_REQUESTS"],
  OKX: ["50011"],
};
const success = {
  Bybit: "0",
  KuCoin: "200000",
  Bitget: "00000",
  OKX: "0",
  MEXC: "0",
};
export function transportCode(error) {
  return ["AbortError", "TimeoutError"].includes(error?.name) ||
    ["ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT"].includes(error?.cause?.code)
    ? "TIMEOUT"
    : "NETWORK";
}
export function httpCode(status) {
  if (status === 429 || status === 418) return "RATE_LIMIT";
  if ([401, 403, 451].includes(status)) return "FORBIDDEN";
  if ([408, 504].includes(status)) return "TIMEOUT";
  if (status >= 500) return "SERVICE";
  return null;
}
function classify(name, http, body) {
  const raw = body?.retCode ?? body?.label ?? body?.code;
  const apiCode = raw == null ? undefined : String(raw);
  const report = (code) => ({
    code,
    http,
    ...(apiCode && /^[A-Za-z0-9_-]{1,40}$/.test(apiCode) ? { apiCode } : {}),
  });
  const httpError = httpCode(http);
  if (httpError) return report(httpError);
  if (limited[name]?.includes(apiCode)) return report("RATE_LIMIT");
  const failed =
    http >= 400 ||
    body?.success === false ||
    (apiCode != null && apiCode !== success[name] && apiCode !== "0");
  if (failed) {
    const msg = String(body?.retMsg ?? body?.msg ?? body?.message ?? "");
    if (
      unlisted[name]?.includes(apiCode) ||
      /(invalid|unknown|nonexistent) (symbol|contract|instrument)|(?:symbol|contract|instrument|trading pair).{0,64}(?:does not exist|not exist|not found|not listed|is invalid|is not valid)/i.test(
        msg,
      )
    )
      return report("UNLISTED");
    if (/too many requests|rate limit/i.test(msg)) return report("RATE_LIMIT");
    return report("API");
  }
  if (body == null || typeof body !== "object") return report("FORMAT");
  return null;
}
export async function requestJson(name, url, fetcher = fetch, options = {}) {
  try {
    const response = await fetcher("https://" + url, {
      signal: options.signal ?? AbortSignal.timeout(8500),
    });
    options.onResponse?.(response);
    let data;
    try {
      data = await response.json();
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      return {
        error: {
          code: httpCode(response.status) || (response.ok ? "FORMAT" : "API"),
          http: response.status,
        },
      };
    }
    const error = classify(name, response.status, data);
    return error ? { error } : { data };
  } catch (error) {
    return { error: { code: transportCode(error) } };
  }
}
