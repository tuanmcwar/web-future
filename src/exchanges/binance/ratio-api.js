import { binanceJson } from "./rest.js";
import { setTimeout as pause } from "node:timers/promises";

export const sources = [
  "globalLongShortAccountRatio",
  "topLongShortAccountRatio",
  "topLongShortPositionRatio",
];
let next = 0,
  blocked = 0;
// Share the budget between manual searches and the Order Book ratio tab.
export async function ratioRequest(path, signal) {
  while (true) {
    signal?.throwIfAborted();
    const wait = Math.max(next, blocked) - Date.now();
    if (wait <= 0) break;
    if (!signal && wait > 12000) throw Error("Binance đang giới hạn truy vấn");
    await pause(Math.min(wait, 1000), undefined, { signal });
  }
  next = Date.now() + 335;
  return binanceJson(
    path,
    AbortSignal.any([AbortSignal.timeout(12000), ...(signal ? [signal] : [])]),
    (r) => {
      if (!r.ok) {
        if ([429, 418].includes(r.status))
          blocked = Math.max(
            blocked,
            Date.now() + 1000 * (Number(r.headers.get("retry-after")) || 300),
          );
      }
    },
  );
}
export function cooldown() {
  return blocked;
}
