import { scale, quoteCandles } from "../candles.js";
const base = "api.bybit.com/v5/market/";
export function bybit(coin) {
  const pair = coin + "USDT";
  return {
    name: "Bybit",
    pair,
    urls: {
      ticker: base + "tickers?category=linear&symbol=" + pair,
      bars: base + "kline?category=linear&interval=15&limit=195&symbol=" + pair,
    },
    parse: (r, l) => {
      const d = r?.result?.list?.[0];
      return {
        price: d?.lastPrice,
        change: scale(d?.price24hPcnt, 100),
        vol: d?.turnover24h,
        rate: d?.fundingRate,
        candles: quoteCandles(l?.result?.list, 6),
        hours: d?.fundingIntervalHour,
      };
    },
  };
}
