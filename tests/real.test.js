import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@libsql/client";
import { cloudStore } from "../src/database/turso.js";
import { tradingDesk, execute } from "../src/modules/trade/real.js";
import { exchange } from "../src/modules/trade/real-api.js";
import { cycles } from "../src/modules/trade/real-history.js";
import { defaults } from "../src/modules/trade/model.js";
import {
  columns,
  total,
  positionTime,
  holdingTime,
} from "../src/modules/trade/columns.js";

const symbol = "BTCUSDT",
  credentials = { key: "k".repeat(32), secret: "s".repeat(32) };
const order = {
  action: "place",
  multi: false,
  symbol,
  side: "SHORT",
  margin: 10,
  marginMode: "CROSS",
  leverage: 20,
  type: "Market",
  entry: 95000,
  tpPct: 5,
  slPct: 10,
  tpType: "Limit",
  slType: "Market",
  confirm: "REAL",
};
const empty = {
  rows: [],
  orders: [],
  positions: [],
  algos: [],
  summary: { available: 400, availableUSDT: 400, multi: false },
};
const ok = () => true;
function fake() {
  const writes = [];
  const call = async (path, params = {}, method = "GET") => {
    if (method !== "GET") writes.push([path, params, method]);
    switch (path) {
      case "v1/accountConfig":
        return {
          canTrade: true,
          dualSidePosition: false,
          multiAssetsMargin: false,
        };
      case "v3/account":
        return {
          assets: [{ asset: "USDT", availableBalance: "400" }],
          positions: [],
        };
      case "v1/exchangeInfo":
        return {
          symbols: [
            {
              symbol,
              status: "TRADING",
              contractType: "PERPETUAL",
              filters: [
                { filterType: "PRICE_FILTER", tickSize: "0.10" },
                {
                  filterType: "LOT_SIZE",
                  stepSize: "0.001",
                  minQty: "0.001",
                  maxQty: "100",
                },
                {
                  filterType: "MARKET_LOT_SIZE",
                  stepSize: "0.001",
                  minQty: "0.001",
                  maxQty: "100",
                },
              ],
            },
          ],
        };
      case "v2/ticker/price":
        return { price: 95000 };
      case "v1/leverageBracket":
        return [
          {
            symbol,
            brackets: [
              { initialLeverage: 50, notionalFloor: 0, notionalCap: 100000 },
            ],
          },
        ];
      case "v1/leverage":
        return { leverage: 20 };
      case "v1/order":
        return { status: "FILLED", executedQty: "0.002", avgPrice: "94000" };
      case "v1/algoOrder":
        return { algoId: 1, algoStatus: "NEW" };
      default:
        return [];
    }
  };
  return { call, writes };
}
test("Hiển thị cột theo tab", () => {
  assert.deepEqual(
    columns(0).map((x) => x.i),
    [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 12, 13],
  );
  assert.deepEqual(
    columns(1).map((x) => x.i),
    [0, 1, 2, 3, 4, 5, 9, 12, 13],
  );
  assert.deepEqual(
    columns(2).map((x) => x.i),
    [0, 1, 2, 4, 6, 14, 15, 8, 10, 11, 12],
  );
  assert.deepEqual(
    columns(3).map((x) => x.i),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13],
  );
});
test("Đóng hai phần, hai lần vào cùng mã vẫn tách phí theo vị thế", () => {
  const trades = [
    [1, "BUY", 2, 10, 0],
    [2, "SELL", 1, 11, 1],
    [4, "SELL", 1, 12, 2],
    [5, "SELL", 1, 14, 0],
    [7, "BUY", 1, 10, 4],
  ].map(([time, side, qty, price, realizedPnl]) => ({
    time,
    side,
    qty,
    price,
    realizedPnl,
    commissionAsset: "USDT",
    commission: "0.1",
    id: time,
  }));
  const income = [3, 6].map((time) => ({
    symbol,
    time,
    asset: "USDT",
    incomeType: "FUNDING_FEE",
    income: time === 3 ? "-0.2" : "0.1",
  }));
  const [latest, first] = cycles(symbol, 0, trades, income);
  assert.equal(total(first).toFixed(2), "2.50");
  assert.equal(total(latest).toFixed(2), "3.90");
  assert.equal(total({ ...first, fees: null }), null);
  assert.equal(total({ ...first, fundingDue: 3 }), null);
  assert.equal(cycles(symbol, 0, trades.slice(1), income).length, 1);
  assert.equal(cycles(symbol, 1, trades.slice(0, 2), income)[0].fees, 0.1);
});
test("Hai môi trường dùng khóa riêng, chỉ chuyển sau lưu và từ chối tab cũ", async (t) => {
  const c = createClient({ url: "file::memory:" });
  t.after(() => c.close());
  const store = await cloudStore(c),
    { writes, call } = fake();
  const env = { TRADING_MASTER_KEY: "aa".repeat(32) };
  const seen = [];
  const desk = () =>
    tradingDesk(store, { read: () => ({ values: {} }) }, env, (pair, mode) => {
      seen.push([mode, pair.key]);
      if (pair.key.startsWith("bad")) throw Error("API lỗi");
      return call;
    });
  const api = desk();
  const book = { action: "book" },
    mode = "REAL",
    demo = {
      key: "d".repeat(32),
      secret: "s".repeat(32),
      mode: "DEMO",
      action: "save",
      revision: "",
    };
  await assert.rejects(api(book, ok));
  const v = await api(demo, ok);
  const old = await api(book, ok);
  assert.equal(old.mode, "DEMO");
  const save = { action: "save", mode, ...credentials, revision: v.revision };
  await api({ ...save, action: "check" }, ok);
  assert.equal((await api(book, ok)).mode, "DEMO");
  await assert.rejects(api({ ...save, key: "bad".repeat(10) }, ok));
  await assert.rejects(api(save, () => false));
  assert.equal((await api(book, ok)).mode, "DEMO");
  const current = await api(save, ok);
  assert.equal(current.mode, mode);
  for (const table of ["trading_real_keys", "trading_demo_keys"])
    assert.ok(
      !store.db
        .prepare("select sealed from " + table)
        .get()
        .sealed.includes(credentials.secret),
    );
  assert.ok(!JSON.stringify(current).includes(credentials.key));
  await assert.rejects(
    api({ ...order, mode, revision: old.revision, nonce: old.nonce }, ok),
  );
  const live = desk();
  const { revision, nonce } = await live(book, ok);
  assert.equal(revision, current.revision);
  assert.deepEqual(seen.at(-1), [mode, credentials.key]);
  assert.equal(writes.length, 0);
  await live({ ...order, mode, revision, nonce }, ok);
  await assert.rejects(live({ ...order, mode, revision, nonce }, ok));
  const back = await live({ action: "save", mode: "DEMO", revision }, ok);
  assert.deepEqual(seen.at(-1), ["DEMO", demo.key]);
  await assert.rejects(live(save, ok));
  assert.equal(writes.length, 5);
  const [, , entry, sl, tp] = writes;
  assert.equal(entry[1].side, "SELL");
  assert.equal(entry[1].quantity, "0.002");
  assert.equal(sl[1].type, "STOP_MARKET");
  assert.equal(sl[1].closePosition, "true");
  assert.equal(sl[1].workingType, "MARK_PRICE");
  assert.equal(sl[1].triggerPrice, "103400.00");
  assert.equal(tp[1].triggerPrice, "89300.00");
  assert.equal(tp[1].reduceOnly, "true");
  const removed = await live(
    { action: "remove", mode: "DEMO", revision: back.revision },
    ok,
  );
  assert.equal(removed.mode, null);
  assert.equal(removed.saved.REAL, true);
  await assert.rejects(live(book, ok));
});
test("Demo gửi lệnh và đọc dữ liệu chỉ từ demo-fapi", async () => {
  const urls = [];
  const call = exchange(credentials, "DEMO", async (url, opts) => {
    urls.push([new URL(url).hostname, opts.method]);
    if (url.includes("/time")) return Response.json({ serverTime: Date.now() });
    return Response.json({});
  });
  await call("v1/order", {}, "POST");
  await call("v3/account");
  await call("v1/klines", {}, "GET", false);
  assert.equal(urls.length, 4);
  assert.ok(urls.every(([host]) => host === "demo-fapi.binance.com"));
  assert.throws(() => exchange(credentials, undefined));
});
test("Không mở chồng, vượt hạn mức hoặc gửi lại khi lỗi SL", async () => {
  const { writes, call } = fake();
  for (const [input, state] of [
    [{ ...order, margin: 200 }, empty],
    [order, { ...empty, positions: [{ symbol }] }],
    [{ ...order, slPct: 0 }, empty],
  ]) {
    await assert.rejects(execute(call, input, state, defaults, ok));
  }
  assert.equal(writes.length, 0);
  await assert.rejects(
    execute(
      async (...args) => {
        if (args[0] === "v1/algoOrder") throw Error();
        return call(...args);
      },
      order,
      empty,
      defaults,
      ok,
    ),
    /ĐÃ KHỚP/,
  );
  assert.equal(writes.filter(([p]) => p === "v1/order").length, 1);
});
test("Đóng chỉ giảm vị thế, giữ nguyên lệnh ngoài web", async () => {
  const { writes, call } = fake();
  const p = {
    id: symbol,
    version: 1,
    status: 0,
    symbol,
    qty: 0.002,
    side: "SHORT",
  };
  await execute(
    call,
    { action: "close", id: symbol, version: 1 },
    { ...empty, rows: [p], algos: [{ symbol, clientAlgoId: "other" }] },
    defaults,
    ok,
  );
  assert.equal(writes.length, 1);
  assert.equal(writes[0][1].reduceOnly, "true");
  assert.equal(writes[0][1].side, "BUY");
});
test("REST REAL giữ nguyên ID dài, không thử lại khi mất phản hồi", async () => {
  let count = 0;
  const call = exchange(credentials, "REAL", async (url, o) => {
    assert.equal(new URL(url).hostname, "fapi.binance.com");
    if (url.includes("/time")) return Response.json({ serverTime: Date.now() });
    count++;
    if (o.method === "POST") throw Error("token" + credentials.secret);
    return new Response('{"orderId":1234567890123456789}');
  });
  assert.equal((await call("v1/order")).orderId, "1234567890123456789");
  await assert.rejects(
    call("v1/order", {}, "POST"),
    (e) => !e.message.includes(credentials.secret),
  );
  assert.equal(count, 2);
});
test("Limit GTC hết hạn không tạo bảo vệ mồ côi", async (t) => {
  const { desk, place, writes } = await gtcFixture(t, {
    status: "EXPIRED",
    executedQty: "0",
  });
  await assert.rejects(place(), /GTC/);
  assert.equal(writes.at(-1)[1].timeInForce, "GTC");
  assert.ok(!writes.some(([path]) => path === "v1/algoOrder"));
});
test("Chỉ hủy bảo vệ cũ sau khi xác nhận cả hai mức mới", async () => {
  const { call, writes } = fake();
  const p = {
    id: symbol,
    symbol,
    side: "LONG",
    entry: 100,
    status: 0,
    version: 1,
    qty: 1,
  };
  const state = {
    ...empty,
    rows: [p],
    algos: [{ symbol, clientAlgoId: "fw-sl-abc" }],
  };
  const action = {
    action: "edit",
    id: symbol,
    version: 1,
    tp: 110,
    sl: 95,
    tpType: "Limit",
    slType: "Market",
  };
  await execute(call, action, state, defaults, ok);
  assert.deepEqual(
    writes.map((x) => x[2]),
    ["POST", "POST", "DELETE"],
  );
  assert.equal(writes.at(-1)[1].clientAlgoId, "fw-sl-abc");
});
test("Telegram đợi TP khớp hoàn toàn, không gửi trùng hoặc lẫn tài khoản", async (t) => {
  const { tradeEvents } = await import("../src/modules/trade/trade-events.js");
  const c = createClient({ url: "file::memory:" });
  t.after(() => c.close());
  const store = await cloudStore(c);
  const sent = [];
  const events = tradeEvents(
    store,
    { read: () => ({ values: { tradeDefaults: { telegram: true } } }) },
    { tradeReady: () => true, trade: (id, s, k, p) => sent.push(p.text) },
  );
  let status = "NEW";
  const g = {
    mode: "DEMO",
    account: "demo-key-id",
    call: async (path) =>
      path.endsWith("algoOrder")
        ? { actualOrderId: "456" }
        : { status, avgPrice: "110" },
  };
  events.record(g, {
    kind: "watch",
    leg: "tp",
    id: "abc",
    symbol,
    side: "LONG",
    entry: 100,
  });
  await events.tick(() => g);
  assert.equal(sent.length, 0);
  status = "FILLED";
  await events.tick(() => ({ ...g, account: "real-key-id" }));
  assert.equal(sent.length, 0);
  await events.tick(() => g);
  await events.tick(() => g);
  assert.equal(sent.length, 1);
  assert.match(sent[0], /DEMO.*BTCUSDT/);
  assert.match(sent[0], /10.00%/);
});

test("Cấu hình Binance tách biệt số dư V3 và không cho gửi lệnh khi thiếu quyền", async (t) => {
  const c = createClient({ url: "file::memory:" });
  t.after(() => c.close());
  const store = await cloudStore(c);
  const { call, writes } = fake();
  let flags = {
    canTrade: true,
    dualSidePosition: false,
    multiAssetsMargin: false,
  };
  const read = async (path, ...params) => {
    if (path === "v1/accountConfig") return flags;
    if (path === "v1/positionSide/dual") return { dualSidePosition: false };
    if (path === "v1/multiAssetsMargin") return { multiAssetsMargin: false };
    return call(path, ...params);
  };
  const api = tradingDesk(
    store,
    { read: () => ({ values: {} }) },
    { TRADING_MASTER_KEY: "ab".repeat(32) },
    () => read,
  );
  const request = {
    action: "check",
    mode: "DEMO",
    revision: "",
    ...credentials,
  };
  for (const [key, value, message] of [
    ["dualSidePosition", true, /Hedge Mode/],

    ["canTrade", false, /canTrade=false/],
    ["canTrade", undefined, /Chưa xác minh.*canTrade/],
  ]) {
    const saved = flags;
    flags = { ...flags, [key]: value };
    await assert.rejects(api(request, ok), message);
    flags = saved;
  }
  flags = {
    canTrade: "true",
    dualSidePosition: "false",
    multiAssetsMargin: "false",
  };
  await api(request, ok);
  flags = { canTrade: true };
  const { revision } = await api({ ...request, action: "save" }, ok);
  const { nonce } = await api({ action: "book" }, ok);
  flags = { canTrade: false };
  await assert.rejects(
    api({ ...order, mode: "DEMO", confirm: "DEMO", nonce, revision }, ok),
    /canTrade=false/,
  );
  assert.equal(writes.length, 0);
});

test("Multi-Assets dùng USD toàn tài khoản, CROSS và không đổi chế độ trên sàn", async (t) => {
  const c = createClient({ url: "file::memory:" });
  t.after(() => c.close());
  const store = await cloudStore(c),
    { call, writes } = fake();
  let multi = true,
    available = "120",
    marginType = "CROSSED";
  const mock = async (path, args, method) => {
    if (path === "v1/accountConfig")
      return {
        canTrade: true,
        dualSidePosition: false,
        multiAssetsMargin: String(multi),
      };
    if (path === "v3/account")
      return {
        positions: [],
        assets: [
          {
            asset: "USDT",
            walletBalance: "3",
            availableBalance: "2",
            initialMargin: "1",
            unrealizedProfit: "0",
          },
          { asset: "BTC", walletBalance: "0.5" },
        ],
        totalWalletBalance: "8300",
        totalInitialMargin: "700",
        totalUnrealizedProfit: "-40.5",
        availableBalance: available,
      };
    if (path === "v1/assetIndex") return { symbol: "USDTUSD", index: "1.2" };
    if (path === "v1/symbolConfig")
      return [{ symbol, marginType, leverage: 10 }];
    if (path === "v3/positionRisk")
      return [{ symbol: "BTCUSDC", positionSide: "BOTH", positionAmt: "1" }];
    return call(path, args, method);
  };
  const desk = tradingDesk(
    store,
    { read: () => ({ values: {} }) },
    { TRADING_MASTER_KEY: "ab".repeat(32) },
    () => mock,
  );
  for (const mode of ["DEMO", "REAL"]) {
    multi = true;
    const status = await desk({ action: "status" }, ok);
    const saved = await desk(
      { action: "save", mode, revision: status.revision, ...credentials },
      ok,
    );
    assert.equal(saved.multi, true);
    const book = () => desk({ action: "book" }, ok);
    const b = await book();
    assert.equal(b.otherCount, 1);
    assert.equal(b.rows.length, 0);
    assert.deepEqual(b.summary, {
      multi: true,
      unit: "USD",
      balance: 8300,
      margin: 700,
      pnl: -40.5,
      available: 120,
      availableUSDT: 100,
      estimated: true,
    });
    const send = async (patch) => {
      const { revision, nonce } = await book();
      return desk(
        {
          ...order,
          multi: true,
          nonce,
          mode,
          confirm: mode,
          revision,
          ...patch,
        },
        ok,
      );
    };
    await assert.rejects(send({ marginMode: "ISOLATED" }), /CROSS/);
    marginType = "ISOLATED";
    await assert.rejects(send({}), /CROSS/);
    marginType = "CROSSED";
    available = "10.1";
    await assert.rejects(send({}), /ký quỹ/);
    available = "120";
    const previous = await book();
    multi = false;
    await assert.rejects(
      desk(
        {
          ...order,
          mode,
          confirm: mode,
          revision: previous.revision,
          nonce: previous.nonce,
          multi: true,
        },
        ok,
      ),
      /đã thay đổi/,
    );
    assert.equal((await book()).summary.unit, "USDT");
    assert.equal((await book()).summary.balance, 3);
    assert.equal(writes.length, 0);
    multi = true;
    await assert.rejects(send({ multi: false }), /đã thay đổi/);
    await send({});
    assert.deepEqual(
      writes.map(([path]) => path),
      ["v1/leverage", "v1/order", "v1/algoOrder", "v1/algoOrder"],
    );
    assert.equal(writes[1][1].quantity, "0.002");
    writes.length = 0;
  }
});
test("Không coi USD bằng USDT khi Binance thiếu chỉ số quy đổi", async () => {
  const { accountSummary } = await import("../src/modules/trade/asset-mode.js");
  const account = {
    assets: [{ asset: "USDT", availableBalance: "15" }],
    availableBalance: "200",
  };
  const offline = async () => {
    throw Error("offline");
  };
  assert.equal(
    (await accountSummary(account, true, offline)).availableUSDT,
    15,
  );
  account.assets = [];
  assert.equal(
    (await accountSummary(account, true, offline)).availableUSDT,
    null,
  );
  account.availableBalance = null;
  assert.equal(
    (
      await accountSummary(account, true, async () => ({
        symbol: "USDTUSD",
        index: "1",
      }))
    ).availableUSDT,
    null,
  );
});

test("Giờ Việt Nam và thời lượng vị thế không giới hạn ở 24 giờ", () => {
  const start = Date.parse("2026-12-24T19:31:00Z");
  const end = Date.parse("2026-12-24T21:12:28Z");
  assert.equal(positionTime(start), "02:31 25/12");
  assert.equal(positionTime(end), "04:12 25/12");
  assert.equal(holdingTime(start, end), "01:41");
  assert.equal(holdingTime(start, start + 1590 * 60000), "26:30");
  assert.equal(holdingTime(start, start + 59000), "00:00");
  assert.equal(positionTime(null), "—");
  assert.equal(holdingTime(null, end), null);
  assert.equal(holdingTime(end, start), null);
});

async function gtcFixture(t, fill = { status: "NEW", executedQty: "0" }) {
  const c = createClient({ url: "file::memory:" });
  t.after(() => c.close());
  const store = await cloudStore(c);
  const { call, writes } = fake();
  const connect =
    () =>
    async (path, params = {}, method = "GET") => {
      if (path === "v1/order") {
        if (method === "POST") writes.push([path, params, method]);
        return {
          symbol,
          side: "SELL",
          orderId: 15,
          avgPrice: "94000",
          ...fill,
        };
      }
      if (path === "v3/positionRisk" && +fill.executedQty && writes.length)
        return [
          {
            symbol,
            positionSide: "BOTH",
            positionAmt: -fill.executedQty,
            entryPrice: "94000",
          },
        ];
      return call(path, params, method);
    };
  const restart = () =>
    tradingDesk(
      store,
      { read: () => ({ values: {} }) },
      { TRADING_MASTER_KEY: "ab".repeat(32) },
      connect,
    );
  const desk = restart();
  await desk(
    { ...credentials, action: "save", mode: "REAL", revision: "" },
    ok,
  );
  const { nonce, revision } = await desk({ action: "book" }, ok);
  return {
    desk,
    fill,
    restart,
    writes,
    store,
    place: () =>
      desk({ ...order, mode: "REAL", revision, nonce, type: "Limit" }, ok),
  };
}
test("GTC chờ, khởi động lại, khớp từng phần, không gửi lại Entry hay SL", async (t) => {
  const { place, restart, fill, writes, store } = await gtcFixture(t);
  assert.equal((await place()).status, 1);
  const current = restart();
  const sent = () =>
    writes.filter(([path]) => path === "v1/algoOrder").map((x) => x[1]);
  await current.tick();
  assert.equal(sent().length, 0);
  Object.assign(fill, { status: "PARTIALLY_FILLED", executedQty: "0.001" });
  await Promise.all([current.tick(), current.tick()]);
  assert.deepEqual(
    sent().map((x) => x.type),
    ["STOP_MARKET", "TAKE_PROFIT"],
  );
  assert.equal(sent()[0].closePosition, "true");
  assert.equal(sent()[1].quantity, "0.001");
  Object.assign(fill, { status: "FILLED", executedQty: "0.002" });
  await restart().tick();
  await current.tick();
  assert.deepEqual(
    sent().map((x) => x.type),
    ["STOP_MARKET", "TAKE_PROFIT", "TAKE_PROFIT"],
  );
  assert.equal(sent()[2].quantity, "0.001");
  assert.equal(writes.filter((x) => x[0] === "v1/order").length, 1);
  assert.equal(
    store.db.prepare("SELECT count(*) AS n FROM trading_watch").get().n,
    0,
  );
});
test("GTC hủy trước khi khớp không tạo TP/SL", async (t) => {
  const { place, desk, fill, writes } = await gtcFixture(t);
  await place();
  fill.status = "CANCELED";
  await desk.tick();
  assert.ok(!writes.some((x) => x[0] === "v1/algoOrder"));
});
test("GTC khớp ngay dùng giá trung bình của sàn", async (t) => {
  const { place, writes } = await gtcFixture(t, {
    status: "FILLED",
    executedQty: "0.002",
  });
  assert.equal((await place()).status, 0);
  assert.deepEqual(
    writes.filter((x) => x[0] === "v1/algoOrder").map((x) => x[1].triggerPrice),
    ["103400.00", "89300.00"],
  );
});
test("Mất phản hồi của SL chỉ tra cứu mã, không gửi trùng", async (t) => {
  const { gtcQueue } = await import("../src/modules/trade/gtc.js");
  const c = createClient({ url: "file::memory:" });
  t.after(() => c.close());
  const store = await cloudStore(c);
  let sent = [],
    legId;
  const fill = {
    symbol,
    status: "FILLED",
    side: "SELL",
    executedQty: "0.002",
    avgPrice: "94000",
    orderId: 5,
  };
  const g = {
    account: "fixture",
    call: async (path, params, method) => {
      if (method === "POST") sent.push(params.type);
      if (path === "v1/order") return fill;
      if (path === "v3/positionRisk")
        return [
          {
            symbol,
            positionSide: "BOTH",
            positionAmt: "-0.002",
            entryPrice: 94000,
          },
        ];
      if (params.type === "STOP_MARKET") {
        legId = params.clientAlgoId;
        throw Error("timeout");
      }
      if (!method) assert.equal(params.clientAlgoId, legId);
      return { algoId: 7, algoStatus: "NEW" };
    },
  };
  const q = gtcQueue(store, () => {});
  await assert.rejects(
    q.submit(
      g,
      { ...order, id: "fw-e-test", tick: "0.10", quantity: "0.002" },
      { type: "LIMIT" },
      ok,
    ),
    /TP\/SL/,
  );
  const resumed = gtcQueue(store, () => {});
  await resumed.tick(g);
  assert.deepEqual(sent, ["LIMIT", "STOP_MARKET", "TAKE_PROFIT"]);
  assert.equal(resumed.pending(g).length, 0);
});
test("Kiểm tra giới hạn trước mọi thao tác ghi, không hạ đòn bẩy thay người dùng", async () => {
  const { writes, call } = fake();
  const capped = async (path, ...args) =>
    path === "v1/leverageBracket"
      ? [
          {
            symbol,
            brackets: [
              { notionalFloor: 0, notionalCap: 150, initialLeverage: 20 },
              { notionalFloor: 150, notionalCap: 100000, initialLeverage: 10 },
            ],
          },
        ]
      : call(path, ...args);
  await assert.rejects(
    execute(capped, order, empty, defaults, ok),
    /tối đa ×14/,
  );
  await assert.rejects(
    execute(
      async (path, ...args) =>
        path === "v1/leverageBracket" ? [] : call(path, ...args),
      order,
      empty,
      defaults,
      ok,
    ),
    /Chưa xác minh/,
  );
  assert.equal(writes.length, 0);
});
test("Giữ đòn bẩy đã khớp với cấu hình, kiểm tra lại -4028 và không lặp lệnh", async () => {
  for (const [initial, actual] of [
    [20, 20],
    [10, 20],
    [10, 10],
  ]) {
    const { writes, call } = fake();
    let posts = 0;
    const change = async (path, ...args) => {
      if (path === "v1/leverage") {
        posts++;
        throw Object.assign(Error(), { code: -4028 });
      }
      if (path === "v1/symbolConfig") return [{ symbol, leverage: actual }];
      return call(path, ...args);
    };
    const task = execute(
      change,
      order,
      { ...empty, symbolConfig: [{ symbol, leverage: initial }] },
      defaults,
      ok,
    );
    if (actual !== 20) await assert.rejects(task, /-4028/);
    else await task;
    assert.equal(posts, initial === 20 ? 0 : 1);
    assert.equal(
      writes.filter(([path]) => path === "v1/order").length,
      actual === 20 ? 1 : 0,
    );
  }
});
