import { scale } from "../candles.js";
const base = "api.mexc.com/api/v1/contract/";
export function mexc(coin, start, end) {
  const pair = coin + "_USDT";
  return {
    name: "MEXC",
    pair,
    urls: {
      ticker: base + "ticker?symbol=" + pair,
      bars:
        base +
        "kline/" +
        pair +
        "?interval=Min15&start=" +
        start / 1000 +
        "&end=" +
        end / 1000,
      funding: base + "funding_rate/" + pair,
    },
    parse: (r, l, f) => {
      const d = r?.data;
      return {
        price: d?.lastPrice,
        change: scale(d?.riseFallRate, 100),
        vol: d?.amount24,
        rate: d?.fundingRate,
        candles: Array.isArray(l?.data?.time)
          ? l.data.time.map((v, i) => [v * 1000, l.data.amount?.[i]])
          : [],
        hours: f?.data?.collectCycle,
      };
    },
  };
}
