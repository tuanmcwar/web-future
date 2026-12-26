import { isIPv4 } from "node:net";

// Only contact the fixed IPv4 endpoint. No cookies, API keys or browser headers.
export function outboundIP(send = fetch, now = Date.now) {
  let pending, last;
  async function lookup() {
    const response = await send("https://api.ipify.org", {
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!response.ok) throw Error("Không nhận được IP.");
    const ip = (await response.text()).trim();
    if (!isIPv4(ip)) throw Error("IPv4 không hợp lệ.");
    last = { ip, checkedAt: now() };
    return last;
  }
  return async function check() {
    const age = last && now() - last.checkedAt;
    if (age >= 0 && age < 5000) return last;
    pending ??= lookup().finally(() => {
      pending = null;
    });
    return pending;
  };
}
