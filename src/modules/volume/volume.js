import { binance } from "../../exchanges/binance/volume.js";
import { bybit } from "../../exchanges/bybit/volume.js";
import { kucoin } from "../../exchanges/kucoin/volume.js";
import { gate } from "../../exchanges/gate/volume.js";
import { bitget } from "../../exchanges/bitget/volume.js";
import { mexc } from "../../exchanges/mexc/volume.js";
import { okx } from "../../exchanges/okx/volume.js";
import { numberOrNull as num } from "../../exchanges/candles.js";
import { requestJson } from "../../exchanges/request.js";
import { periods, step } from "./periods.js";

// IDs also select the corresponding client logo. Preserve their order.
const exchanges = [binance, bybit, kucoin, gate, bitget, mexc, okx];
async function loadRow(feed, id, end, fetcher) {
  const { name, pair, urls, parse } = feed;
  const issues = {},
    data = {};
  await Promise.all(
    Object.entries(urls).map(async ([key, url]) => {
      const result = await requestJson(name, url, fetcher);
      if (result.error) issues[key] = result.error;
      else data[key] = result.data;
    }),
  );
  const base = { id, name, pair, issues };
  try {
    const parsed = parse(data.ticker, data.bars, data.funding);
    const { candles } = parsed;
    const price = num(parsed.price),
      vol = num(parsed.vol),
      rate = num(parsed.rate),
      change = num(parsed.change);
    const hours = num(
      data.interval?.find?.((d) => d?.symbol === pair)?.fundingIntervalHours ??
        parsed.hours,
    );
    if (
      !(price > 0) ||
      change == null ||
      (!feed.volumeFromBars && (vol == null || vol < 0))
    )
      issues.ticker ??= { code: "INCOMPLETE" };
    if (!candles.length) issues.bars ??= { code: "INCOMPLETE" };
    if (rate == null) {
      const field = feed.rateSource ?? "ticker";
      issues[field] ??= { code: "INCOMPLETE" };
    }
    return {
      ...base,
      price: price > 0 ? price : null,
      change,
      vol: vol != null && vol >= 0 ? vol : null,
      rate,
      hours: hours > 0 ? hours : null,
      windows: periods(candles, end),
    };
  } catch {
    issues.ticker ??= { code: "FORMAT" };
    return base;
  }
}
export async function loadVolume(coin, fetcher = fetch, at = Date.now()) {
  const end = Math.floor(at / step) * step;
  const rows = await Promise.all(
    exchanges.map((make, id) =>
      loadRow(make(coin, end - 194 * step, end), id, end, fetcher),
    ),
  );
  return { at, end, rows };
}
const cache = new Map();
export function multiVolume(coin) {
  const prev = cache.get(coin);
  if (prev?.until > Date.now()) return prev.data;
  if (cache.size >= 100) cache.delete(cache.keys().next().value);
  const data = loadVolume(coin);
  cache.set(coin, { until: Date.now() + 25000, data });
  return data;
}
