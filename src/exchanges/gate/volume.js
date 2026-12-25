const base = "api.gateio.ws/api/v4/futures/usdt/";
export function gate(coin) {
  const pair = coin + "_USDT";
  return {
    name: "Gate",
    pair,
    urls: {
      ticker: base + "tickers?contract=" + pair,
      bars: base + "candlesticks?contract=" + pair + "&interval=15m&limit=195",
      funding: base + "contracts/" + pair,
    },
    parse: (r, l, f) => {
      const d = r?.[0];
      return {
        price: d?.last,
        change: d?.change_percentage,
        vol: d?.volume_24h_quote,
        rate: d?.funding_rate,
        candles: Array.isArray(l)
          ? l.filter(Boolean).map((q) => [q.t * 1000, q.sum])
          : [],
        hours: f?.funding_interval / 3600,
      };
    },
  };
}
