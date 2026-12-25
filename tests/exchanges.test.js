import test from "node:test";
import assert from "node:assert/strict";
import { requestJson } from "../src/exchanges/request.js";
import { binanceJson } from "../src/exchanges/binance/rest.js";
import { loadVolume } from "../src/modules/volume/volume.js";
import { statusFor } from "../src/shared/exchange-errors.js";
import { step } from "../src/modules/volume/periods.js";

const now = 200 * step;
const times = Array.from({ length: 192 }, (_, i) => now - (i + 1) * step);
const candles = times.map((t) => [t, 1, 1, 1, 1, 9, 3, 3]);
function mock(url) {
  const path = new URL(url).pathname;
  let result;
  if (url.includes("binance.com")) {
    result = path.endsWith("klines")
      ? candles
      : path.endsWith("premiumIndex")
        ? { lastFundingRate: "0" }
        : path.endsWith("fundingInfo")
          ? [{ symbol: "BTCUSDT", fundingIntervalHours: 8 }]
          : { lastPrice: "42", quoteVolume: "288", priceChangePercent: "2" };
  } else if (url.includes("bybit.com")) {
    result = {
      retCode: 0,
      result: {
        list: path.endsWith("kline")
          ? candles
          : [
              {
                lastPrice: "42",
                price24hPcnt: 0.02,
                turnover24h: "288",
                fundingRate: "0",
              },
            ],
      },
    };
  } else if (url.includes("kucoin.com")) {
    result = {
      code: "200000",
      data: path.endsWith("query")
        ? candles
        : {
            lastTradePrice: "42",
            priceChgPct: 0.02,
            turnoverOf24h: 288,
            fundingFeeRate: "0",
          },
    };
  } else if (url.includes("gateio.ws")) {
    result = path.endsWith("candlesticks")
      ? times.map((t) => ({ t: t / 1000, sum: 3 }))
      : path.endsWith("tickers")
        ? [
            {
              last: 42,
              change_percentage: 2,
              volume_24h_quote: 288,
              funding_rate: 0,
            },
          ]
        : { funding_interval: 28800 };
  } else if (url.includes("bitget.com")) {
    result = {
      code: "00000",
      data: path.endsWith("candles")
        ? candles
        : [
            {
              lastPr: 42,
              quoteVolume: 288,
              change24h: 0.02,
              fundingRate: 0,
              fundingRateInterval: 8,
            },
          ],
    };
  } else if (url.includes("mexc.com")) {
    result = {
      success: true,
      code: 0,
      data: path.includes("kline")
        ? { time: times.map((t) => t / 1000), amount: times.map(() => 3) }
        : {
            lastPrice: 42,
            riseFallRate: 0.02,
            amount24: 288,
            fundingRate: "0",
          },
    };
  } else if (url.includes("okx.com")) {
    result = {
      code: "0",
      data: path.endsWith("candles")
        ? candles
        : [{ last: 42, open24h: 42 / 1.02, fundingRate: 0 }],
    };
  } else throw Error("Unknown URL");
  return Response.json(result);
}
test("7 sàn trả cùng đơn vị, đúng mã hợp đồng và khung nến", async () => {
  const { rows } = await loadVolume("BTC", mock, now);
  assert.deepEqual(
    rows.map((r) => r.pair),
    [
      "BTCUSDT",
      "BTCUSDT",
      "XBTUSDTM",
      "BTC_USDT",
      "BTCUSDT",
      "BTC_USDT",
      "BTC-USDT-SWAP",
    ],
  );
  for (const r of rows) {
    assert.equal(r.price, 42, r.name);
    assert.ok(Math.abs(r.change - 2) < 1e-8, r.name);
    assert.equal(r.rate, 0, r.name);
    assert.equal(r.vol ?? r.windows[24][0], 288, r.name);
    for (const h of [1, 4, 12, 24]) {
      assert.deepEqual(r.windows[h], [12 * h, 12 * h], r.name);
      assert.equal(statusFor(r, h), null, r.name);
    }
  }
});
test("Một nguồn lỗi không xóa dữ liệu hợp lệ của sàn hoặc các sàn khác", async () => {
  const { rows } = await loadVolume(
    "BTC",
    (url) =>
      url.includes("premiumIndex")
        ? new Response("denied", { status: 403 })
        : url.includes("bybit.com") && url.includes("kline")
          ? Response.json({ retCode: 10006 })
          : mock(url),
    now,
  );
  assert.equal(rows[0].rate, null);
  assert.equal(rows[0].vol, 288);
  assert.equal(statusFor(rows[0], 24).label, "Truy cập bị từ chối");
  assert.equal(rows[1].vol, 288);
  assert.equal(rows[1].windows[1][0], null);
  assert.equal(statusFor(rows[1], 1).label, "Giới hạn API");
  assert.ok(rows.slice(2).every((r) => statusFor(r, 1) === null));
});
test("Phân biệt mã cặp không tồn tại với phản hồi thiếu, HTTP 403, 429 và lỗi sàn", async () => {
  for (const [name, body, http, code] of [
    ["Binance", { code: -1121 }, 400, "UNLISTED"],
    ["Bybit", { retCode: 10006 }, 200, "RATE_LIMIT"],
    ["KuCoin", { code: "116403" }, 400, "UNLISTED"],
    ["Gate", { label: "CONTRACT_NOT_FOUND" }, 404, "UNLISTED"],
    [
      "Bitget",
      { code: "40034", msg: "Symbol does not exist" },
      400,
      "UNLISTED",
    ],
    [
      "MEXC",
      { success: false, message: "Contract does not exist" },
      200,
      "UNLISTED",
    ],
    ["OKX", { code: "51001" }, 200, "UNLISTED"],
    ["OKX", {}, 403, "FORBIDDEN"],
    ["OKX", {}, 429, "RATE_LIMIT"],
    ["OKX", {}, 503, "SERVICE"],
    ["Gate", {}, 404, "API"],
  ]) {
    const { error } = await requestJson(name, "mock", () =>
      Response.json(body, { status: http }),
    );
    assert.equal(error.code, code, name);
  }
  const { rows } = await loadVolume("BTC", () => Response.json({}), now);
  assert.ok(
    rows.every(
      (r) => statusFor(r, 24).label === "Không đủ dữ liệu" && r.vol === null,
    ),
  );
});
test("Phân biệt lỗi kết nối, hết thời gian và JSON sai định dạng", async () => {
  for (const [cause, code] of [
    [new TypeError("fetch failed"), "NETWORK"],
    [new DOMException("timeout", "TimeoutError"), "TIMEOUT"],
  ]) {
    const { error } = await requestJson("Binance", "mock", () =>
      Promise.reject(cause),
    );
    assert.equal(error.code, code);
  }
  const { error } = await requestJson(
    "Gate",
    "mock",
    () => new Response("<html/>"),
  );
  assert.equal(error.code, "FORMAT");
});
test("Giữ thời gian chờ giới hạn Binance và tín hiệu hủy", async () => {
  await assert.rejects(
    binanceJson(
      "test",
      null,
      () => 5000,
      () => new Response("", { status: 429 }),
    ),
    { code: "RATE_LIMIT", retryMs: 5000 },
  );
  const ctrl = new AbortController();
  ctrl.abort();
  await assert.rejects(
    binanceJson("test", ctrl.signal, null, () =>
      Promise.reject(ctrl.signal.reason),
    ),
    { name: "AbortError" },
  );
});
