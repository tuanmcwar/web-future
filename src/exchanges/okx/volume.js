import { quoteCandles } from "../candles.js";
const base = "www.okx.com/api/v5/";
export function okx(coin) {
  const pair = coin + "-USDT-SWAP";
  return {
    name: "OKX",
    pair,
    rateSource: "funding",
    volumeFromBars: true,
    urls: {
      ticker: base + "market/ticker?instId=" + pair,
      bars: base + "market/candles?instId=" + pair + "&bar=15m&limit=195",
      funding: base + "public/funding-rate?instId=" + pair,
    },
    parse: (r, l, f) => {
      const d = r?.data?.[0],
        z = f?.data?.[0];
      return {
        price: d?.last,
        change:
          d?.last > 0 && d?.open24h > 0 ? (d.last / d.open24h - 1) * 100 : null,
        vol: null,
        rate: z?.fundingRate,
        candles: quoteCandles(l?.data, 7),
        hours: (z?.nextFundingTime - z?.fundingTime) / 3600000,
      };
    },
  };
}
