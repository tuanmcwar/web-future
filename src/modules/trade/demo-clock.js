const cache = new WeakMap();
export class DemoError extends Error {}
export async function syncClock(send = fetch, force = false) {
  const cached = cache.get(send);
  if (!force && cached && Math.abs(Date.now() - cached.at) < 1800000)
    return cached.offset;
  const start = Date.now();
  const r = await send("https://demo-fapi.binance.com/fapi/v1/time", {
    method: "GET",
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  const { serverTime } = await r.json();
  const at = Date.now();
  if (
    !r.ok ||
    !Number.isSafeInteger(serverTime) ||
    serverTime <= 0 ||
    at - start > 3500
  )
    throw new DemoError(
      "Không đồng bộ được giờ Binance Demo. Kiểm tra kết nối.",
    );
  const offset = serverTime - Math.round((start + at) / 2);
  cache.set(send, { at, offset });
  return offset;
}
export function startClock() {
  const sync = () => syncClock(fetch, true).catch(() => {});
  sync();
  setInterval(sync, 1800000).unref();
}
