import { scale, quoteCandles } from "../candles.js";
const base = "api.bitget.com/api/v2/mix/market/";
export function bitget(coin) {
  const pair = coin + "USDT";
  return {
    name: "Bitget",
    pair,
    urls: {
      ticker: base + "ticker?symbol=" + pair + "&productType=USDT-FUTURES",
      bars:
        base +
        "candles?symbol=" +
        pair +
        "&productType=USDT-FUTURES&granularity=15m&limit=195",
      funding:
        base + "current-fund-rate?symbol=" + pair + "&productType=usdt-futures",
    },
    parse: (r, l, f) => {
      const d = r?.data?.[0];
      return {
        price: d?.lastPr,
        change: scale(d?.change24h, 100),
        vol: d?.quoteVolume,
        rate: d?.fundingRate,
        candles: quoteCandles(l?.data, 6),
        hours: f?.data?.[0]?.fundingRateInterval,
      };
    },
  };
}
