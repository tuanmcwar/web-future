import { scale, quoteCandles } from "../candles.js";
const base = "api-futures.kucoin.com/api/v1/";
export function kucoin(coin, start, end) {
  const pair = coin === "BTC" ? "XBTUSDTM" : coin + "USDTM";
  return {
    name: "KuCoin",
    pair,
    urls: {
      ticker: base + "contracts/" + pair,
      bars:
        base +
        "kline/query?symbol=" +
        pair +
        "&granularity=15&from=" +
        start +
        "&to=" +
        end,
    },
    parse: (r, l) => {
      const d = r?.data;
      return {
        price: d?.lastTradePrice,
        change: scale(d?.priceChgPct, 100),
        vol: d?.turnoverOf24h,
        rate: d?.fundingFeeRate,
        candles: quoteCandles(l?.data, 6),
        hours: d?.fundingRateGranularity / 3600000,
      };
    },
  };
}
