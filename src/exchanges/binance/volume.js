import { quoteCandles } from "../candles.js";
const base = "fapi.binance.com/fapi/v1/";
export function binance(coin) {
  const pair = coin + "USDT";
  return {
    name: "Binance",
    pair,
    rateSource: "funding",
    urls: {
      ticker: base + "ticker/24hr?symbol=" + pair,
      bars: base + "klines?interval=15m&limit=195&symbol=" + pair,
      funding: base + "premiumIndex?symbol=" + pair,
      interval: base + "fundingInfo",
    },
    parse: (r, l, f) => ({
      price: r?.lastPrice,
      change: r?.priceChangePercent,
      vol: r?.quoteVolume,
      rate: f?.lastFundingRate,
      candles: quoteCandles(l, 7),
    }),
  };
}
