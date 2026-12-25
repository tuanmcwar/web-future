import { requestJson } from "../request.js";
import { exchangeMessages } from "../../shared/exchange-errors.js";

// Scanners keep their own pacing and their original cancellation signals.
export async function binanceJson(path, signal, onResponse, fetcher = fetch) {
  let retryMs = 0;
  const { data, error } = await requestJson(
    "Binance",
    "fapi.binance.com/" + path,
    fetcher,
    {
      signal,
      onResponse(response) {
        retryMs = onResponse?.(response) || 0;
      },
    },
  );
  if (error) {
    if (signal?.aborted && signal.reason?.name !== "TimeoutError")
      signal.throwIfAborted();
    const status = error.http >= 400 ? " HTTP " + error.http : "";
    throw Object.assign(
      new Error("Binance" + status + " · " + exchangeMessages[error.code]),
      {
        ...error,
        retryMs,
        name: error.code === "TIMEOUT" ? "TimeoutError" : "ExchangeError",
      },
    );
  }
  return data;
}
