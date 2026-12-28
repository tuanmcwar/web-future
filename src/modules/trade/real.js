import { brackets, allows, maximum } from "./leverage.js";
import { gtcQueue } from "./gtc.js";
import { accountSummary } from "./asset-mode.js";
import { tradeEvents } from "./trade-events.js";
import { createHash, randomUUID } from "node:crypto";
import { connection } from "./connection.js";

import { exchange, quantize } from "./real-api.js";
import { history } from "./real-history.js";
import { defaults, plan, target } from "./model.js";
const check = (ok, msg = "Dữ liệu Binance không hợp lệ.") => {
  if (!ok) throw Error(msg);
};
import { protectionStatus, owned } from "./protection-status.js";
import { userStream } from "./user-stream.js";
const opposite = (side) => (side === "LONG" ? "SELL" : "BUY");
const uid = () => randomUUID().replaceAll("-", "").slice(0, 26);
export function tradeTags(rows) {
  return rows
    .filter(
      (p) => p.status === 0 || (p.status === 1 && p.canCancel && p.qty > 0),
    )
    .map(
      ({ symbol, side, status, entry, qty, leverage, margin, pnl, legs }) => ({
        symbol,
        side,
        status,
        entry,
        qty,
        leverage,
        margin,
        pnl,
        tp: legs?.tp.map((l) => l.price),
        sl: legs?.sl.map((l) => l.price),
      }),
    );
}
async function snapshot(call, multi) {
  const [account, orders, algos, marks, config, risk] = await Promise.all([
    call("v3/account"),
    call("v1/openOrders"),
    call("v1/openAlgoOrders"),
    call("v1/premiumIndex", {}, "GET", false),
    call("v1/symbolConfig"),
    call("v3/positionRisk"),
  ]);

  check(
    [
      account.assets,
      orders,
      algos,
      marks,
      config,
      account.positions,
      risk,
    ].every(Array.isArray),
  );
  const positions = risk.filter((x) => +x.positionAmt !== 0);
  check(
    positions.every((x) => x.positionSide === "BOTH"),
    "Trade hỗ trợ One-way và USDT.",
  );
  const rows = [],
    quotes = {};
  for (const x of [...positions, ...orders]) {
    if (!x.symbol.endsWith("USDT")) continue;
    const symbol = x.symbol,
      active = x.positionAmt != null,
      conf = config.find((c) => c.symbol === symbol);
    const q = marks.find((m) => m.symbol === symbol);
    check(conf && q && +q.markPrice > 0 && symbol.endsWith("USDT"));
    quotes[symbol] = {
      mark: +q.markPrice,
      last: +q.markPrice,
      rate: +q.lastFundingRate,
      nextFundingTime: +q.nextFundingTime,
    };
    const entry = active ? +x.entryPrice : +x.price;
    const p = {
      symbol,

      id: active ? symbol : String(x.orderId),
      status: active ? 0 : 1,
      side: (active ? +x.positionAmt > 0 : x.side === "BUY") ? "LONG" : "SHORT",
      qty: active ? Math.abs(+x.positionAmt) : +x.origQty - +x.executedQty,
      marginMode: conf.marginType === "ISOLATED" ? "ISOLATED" : "CROSS",
      leverage: +conf.leverage,
      entry,
      margin: active
        ? +x.initialMargin
        : (+x.price * (+x.origQty - +x.executedQty)) / +conf.leverage,
      pnl: active ? +x.unRealizedProfit : null,
      canCancel:
        !active &&
        x.closePosition !== true &&
        x.closePosition !== "true" &&
        (x.reduceOnly === false || x.reduceOnly === "false") &&
        x.type === "LIMIT",
      ...(!active ? { tif: x.timeInForce, filledQty: +x.executedQty } : {}),
    };
    if (active) Object.assign(p, protectionStatus(p, algos, orders));
    p.version = [
      p.id,
      x.updateTime,
      p.qty,
      p.side,
      p.entry,
      p.tp,
      p.sl,
      JSON.stringify(p.legs),
    ].join("/");
    rows.push(p);
  }
  return {
    summary: await accountSummary(account, multi, call),
    symbolConfig: config,
    crossSymbols: new Set(
      config
        .filter((c) => ["CROSSED", "CROSS"].includes(c.marginType))
        .map((c) => c.symbol),
    ),
    otherCount: positions.length + orders.length - rows.length,
    rows,
    positions,
    orders,
    algos,
    quotes,
  };
}
export async function execute(
  call,
  input,
  state,
  config,
  valid,
  record = () => {},
  queue,
) {
  // A notification failure must never interrupt protection or trigger an order retry.
  function event(data) {
    try {
      record(data);
    } catch {
      console.warn("Không ghi được thông báo giao dịch.");
    }
  }
  const { action } = input,
    p = state.rows.find((x) => x.id === input.id);
  check(
    action === "place" || (p && p.version === input.version),
    "Trạng thái đã đổi, tải lại trước khi xác nhận.",
  );
  const symbol = action === "place" ? input.symbol : p.symbol;
  check(typeof symbol === "string" && /^[A-Z0-9]{2,30}USDT$/.test(symbol));
  const send = (path, args, method = "POST") =>
    call("v1/" + path, { symbol, ...args }, method);
  const old = state.algos.filter((a) => a.symbol === symbol);
  const clear = async () => {
    for (const a of old.filter(owned))
      await call("v1/algoOrder", { clientAlgoId: a.clientAlgoId }, "DELETE");
  };
  check(valid(), "Phiên hoặc tài khoản đã thay đổi.");
  if (action === "cancel") {
    check(p.status === 1 && p.canCancel);
    await send("order", { orderId: p.id }, "DELETE");
    return;
  }
  if (action === "close") {
    check(p.status === 0);
    const res = await send("order", {
      side: opposite(p.side),
      type: "MARKET",
      quantity: String(p.qty),
      reduceOnly: "true",
      newOrderRespType: "RESULT",
      newClientOrderId: "fw-c-" + uid(),
    });
    check(res.status === "FILLED", "Kiểm tra lượng còn mở trên Binance.");
    event({
      kind: "close",
      id: res.orderId,
      symbol,
      side: p.side,
      entry: p.entry,
      exit: +res.avgPrice,
    });
    await clear();
    return;
  }
  check(action === "place" || (action === "edit" && p.status === 0));
  check(
    !state.orders.some((x) => x.symbol === symbol) && old.every(owned),
    "Xử lý lệnh chờ hoặc TP/SL khác trên Binance trước.",
  );
  if (action === "place" && state.summary.multi) {
    check(
      input.marginMode === "CROSS",
      "Multi-Assets chỉ hỗ trợ CROSS. Xem lại lệnh.",
    );
    check(
      state.crossSymbols.has(symbol),
      "Chưa xác nhận CROSS cho mã này. Kiểm tra cấu hình Binance.",
    );
  }
  const info = await call("v1/exchangeInfo", {}, "GET", false);
  const coin = info.symbols.find(
    (x) =>
      x.symbol === symbol &&
      x.status === "TRADING" &&
      x.contractType === "PERPETUAL",
  );
  check(coin);
  const filter = (k) => coin.filters.find((x) => x.filterType === k);
  const tick = filter("PRICE_FILTER")?.tickSize;
  check(+tick > 0, "Thiếu bước giá Binance.");
  const side = action === "place" ? input.side : p.side;
  check(["LONG", "SHORT"].includes(side));
  const levels = (entry) =>
    ["sl", "tp"].map((k) => {
      const triggerPrice = quantize(
        action === "edit"
          ? +input[k]
          : target(entry, side, k, input[k + "Pct"], false).price,
        tick,
        true,
      );
      check(
        target(entry, side, k, +triggerPrice, true).valid &&
          ["Market", "Limit"].includes(input[k + "Type"]),
        "Kiểm tra mức TP/SL.",
      );
      return { k, triggerPrice, market: input[k + "Type"] === "Market" };
    });
  async function protect(entry, qty) {
    for (const { k, triggerPrice, market } of levels(entry)) {
      const type =
        (k === "sl" ? "STOP" : "TAKE_PROFIT") + (market ? "_MARKET" : "");
      const id = "fw-" + k + "-" + uid();
      const res = await send("algoOrder", {
        algoType: "CONDITIONAL",
        side: opposite(side),
        type,
        workingType: "MARK_PRICE",
        triggerPrice,
        clientAlgoId: id,
        ...(market
          ? { closePosition: "true" }
          : {
              reduceOnly: "true",
              price: triggerPrice,
              timeInForce: "GTC",
              quantity: qty,
            }),
      });
      check(
        res.algoId && res.algoStatus === "NEW",
        "Không xác nhận được TP/SL.",
      );
      event({ kind: "watch", leg: k, id, symbol, side, entry });
    }
  }
  if (action === "edit") {
    check(valid());
    await protect(p.entry, String(p.qty));
    await clear();
    return;
  }
  check(
    !state.positions.some((x) => x.symbol === symbol) && !old.length,
    "Cặp này đã có vị thế hoặc còn lệnh điều kiện. Kiểm tra trên Binance.",
  );
  check(
    state.rows.length + (state.otherCount || 0) < config.maxTrades &&
      input.margin <= config.maxMargin &&
      Number.isFinite(state.summary.availableUSDT) &&
      input.margin <= state.summary.availableUSDT,
    "Vượt giới hạn lệnh hoặc ký quỹ.",
  );
  const market = input.type === "Market";
  if (!market) check(queue, "Thiếu dịch vụ theo dõi Limit GTC.");
  check(
    (market || input.type === "Limit") &&
      ["ISOLATED", "CROSS"].includes(input.marginMode),
  );
  const px = market
    ? +(await call("v2/ticker/price", { symbol }, "GET", false)).price
    : +quantize(input.entry, tick, true);
  check(
    Math.abs(px / input.entry - 1) < 0.005,
    "Giá thay đổi từ 0,5%. Xem lại lệnh.",
  );
  const order = plan(side, px, { ...input, tp: input.tpPct, sl: input.slPct });
  check(order);
  const lot = filter(market ? "MARKET_LOT_SIZE" : "LOT_SIZE");
  check(
    lot && (+lot.stepSize > 0 || +filter("LOT_SIZE")?.stepSize > 0),
    "Thiếu bước khối lượng Binance.",
  );
  const quantity = quantize(
    order.qty,
    +lot.stepSize ? lot.stepSize : filter("LOT_SIZE").stepSize,
  );
  check(
    +quantity >= +lot.minQty &&
      +quantity <= +lot.maxQty &&
      quantity * px >= +(filter("MIN_NOTIONAL")?.notional || 0),
    "Khối lượng ngoài giới hạn Binance.",
  );
  levels(px);
  const tiers = await brackets(call, symbol);
  const max = maximum(tiers, input.margin);
  check(
    allows(tiers, input.margin, input.leverage),
    max
      ? symbol + " · Đòn bẩy tối đa ×" + max + " với ký quỹ này. Hãy chọn lại."
      : symbol + " · Kiểm tra lại ký quỹ và đòn bẩy.",
  );
  check(valid());
  if (!state.summary.multi)
    try {
      await send("marginType", {
        marginType: input.marginMode === "CROSS" ? "CROSSED" : "ISOLATED",
      });
    } catch (e) {
      if (e.code !== -4046) throw e;
    }
  check(valid(), "Phiên hoặc tài khoản đã thay đổi.");
  const current = state.symbolConfig?.find((c) => c.symbol === symbol);
  if (+current?.leverage !== input.leverage) {
    try {
      const leverage = await send("leverage", { leverage: input.leverage });
      check(+leverage.leverage === input.leverage);
    } catch (e) {
      if (e.code !== -4028) throw e;
      const fresh = await call("v1/symbolConfig", { symbol });
      check(
        +fresh.find((c) => c.symbol === symbol)?.leverage === input.leverage,
        symbol +
          " · Binance -4028 · Không đặt được đòn bẩy ×" +
          input.leverage +
          ". Hãy kiểm tra giới hạn tài khoản và chọn lại.",
      );
    }
  }
  check(valid());
  const id = "fw-e-" + uid();
  const params = {
    symbol,
    side: side === "LONG" ? "BUY" : "SELL",
    type: market ? "MARKET" : "LIMIT",
    quantity,
    newOrderRespType: "RESULT",
    newClientOrderId: id,
  };
  if (!market) {
    return queue(
      {
        id,
        symbol,
        side,
        quantity,
        tick,
        tpPct: input.tpPct,
        slPct: input.slPct,
        tpType: input.tpType,
        slType: input.slType,
      },
      { ...params, price: quantize(px, tick, true), timeInForce: "GTC" },
      valid,
    );
  }
  const res = await send("order", params);
  check(
    +res.executedQty > 0 && +res.avgPrice > 0,
    "Chưa xác nhận khớp. Kiểm tra vị thế và TP/SL ngay trên Binance.",
  );
  try {
    const [sl, tp] = levels(+res.avgPrice);
    event({
      kind: "entry",
      id: res.orderId,
      symbol,
      side,
      entry: +res.avgPrice,
      tp: +tp.triggerPrice,
      sl: +sl.triggerPrice,
    });
    await protect(+res.avgPrice, res.executedQty);
  } catch {
    throw Error(
      "ĐÃ KHỚP nhưng chưa xác nhận đủ SL/TP. Kiểm tra và bảo vệ vị thế NGAY trên Binance.",
    );
  }
}

export function tradingDesk(
  store,
  options,
  env = process.env,
  connect = exchange,
  notices,
) {
  const events = tradeEvents(store, options, notices);
  const queue = gtcQueue(store, events.record);
  let maintenance;
  const account = connection(store, env);
  let current,
    writing = false;
  function active() {
    const { mode, revision } = account.selected();
    if (!mode) throw Error("Chọn và lưu tài khoản tại Cài đặt → Trading.");
    if (current?.revision !== revision) {
      current?.stream?.stop();
      const pair = account.credentials(mode);
      const accountId = createHash("sha256")
        .update(mode + ":" + pair.key)
        .digest("hex");
      current = {
        mode,
        revision,
        nonce: uid(),
        account: accountId,
        call: connect(pair, mode),
        generation: 0,
      };
      const g = current;
      if (connect === exchange)
        g.stream = userStream(g.call, mode, (type) => {
          g.generation++;
          if (type === "ORDER_TRADE_UPDATE" && g === current && !writing)
            void monitor(g).catch(() => {
              g.gtcWarning = "Chưa kiểm tra được Limit GTC.";
            });
        });
    }
    return current;
  }
  function monitor(g) {
    if (writing || maintenance || !queue.pending(g).length)
      return maintenance || Promise.resolve();
    maintenance = queue.tick(g).finally(() => {
      maintenance = null;
    });
    return maintenance;
  }
  async function verify(call) {
    // Account Information V3 reports balances, not trading permissions.
    const config = await call("v1/accountConfig");
    const flag = (value) => {
      if (value === true || value === "true") return true;
      if (value === false || value === "false") return false;
      return undefined;
    };
    const trading = flag(config.canTrade);
    let dual = flag(config.dualSidePosition);
    let multi = flag(config.multiAssetsMargin);
    if (dual === undefined)
      dual = flag((await call("v1/positionSide/dual")).dualSidePosition);
    if (multi === undefined)
      multi = flag((await call("v1/multiAssetsMargin")).multiAssetsMargin);
    const issues = [];
    if (dual === true)
      issues.push("Tài khoản đang dùng Hedge Mode. Web chỉ hỗ trợ One-way.");
    if (trading === false)
      issues.push(
        "Binance báo tài khoản chưa được phép giao dịch Futures (canTrade=false).",
      );
    const missing = Object.entries({
      canTrade: trading,
      dualSidePosition: dual,
      multiAssetsMargin: multi,
    })
      .filter(([, value]) => value === undefined)
      .map(([name]) => name);
    if (missing.length)
      issues.push(
        "Chưa xác minh được cấu hình Binance (" + missing.join(", ") + ").",
      );
    check(!issues.length, issues.join(" "));
    return multi;
  }
  const handle = async (input, valid) => {
    const cmd = input.action;
    check(valid(), "Phiên đã hết hạn.");
    if (cmd === "status") return account.status();
    check(!writing, "Đang xử lý yêu cầu giao dịch.");
    if (cmd === "brackets") {
      const g = active();
      check(
        input.revision === g.revision &&
          typeof input.symbol === "string" &&
          /^[A-Z0-9]{2,30}USDT$/.test(input.symbol),
      );
      const tiers = await brackets(g.call, input.symbol);
      check(valid() && g === current);
      return { symbol: input.symbol, tiers };
    }
    if (cmd === "tagMark") {
      const g = active(),
        symbol = input.symbol;
      check(
        g.revision === input.revision &&
          g.cached?.data.rows.some(
            (p) => p.symbol === symbol && p.status === 0,
          ),
      );
      const quote = await g.call("v1/premiumIndex", { symbol }, "GET", false);
      check(
        valid() &&
          g === current &&
          quote.symbol === symbol &&
          Number.isFinite(+quote.markPrice) &&
          +quote.markPrice > 0,
      );
      return { mark: +quote.markPrice };
    }
    if (cmd === "tags" && !account.selected().mode)
      return { mode: null, rows: [] };
    if (cmd === "book" || cmd === "tags") {
      const g = active();
      if (g.call.limited?.())
        throw Error(
          "Binance " +
            g.mode +
            " -1003 · Đã đạt giới hạn yêu cầu. Tạm dừng đồng bộ.",
        );
      const online = g.stream?.touch();
      const ttl =
        g.cached?.generation !== g.generation ? 3500 : online ? 25000 : 12000;
      if (!g.cached || Date.now() - g.cached.at > ttl) {
        const generation = g.generation;
        const nonce = g.nonce;
        g.pending ??= verify(g.call)
          .then((multi) => snapshot(g.call, multi))
          .finally(() => {
            g.pending = null;
          });
        const data = await g.pending;
        check(valid() && g === current && !writing && nonce === g.nonce);
        g.cached = { at: Date.now(), data, generation };
      }
      const data = g.cached.data;
      if (cmd === "tags")
        return {
          mode: g.mode,
          revision: g.revision,
          at: g.cached.at,
          rows: tradeTags(data.rows),
        };
      const key = data.rows.map((x) => x.version).join(",");

      if (
        !g.loading &&
        (key !== g.key ||
          Date.now() - (g.historyAt || 0) > (g.historyFailed ? 30000 : 120000))
      ) {
        g.loading = true;
        g.historyFailed = false;
        g.historyError = "";
        g.key = key;
        g.historyAt = Date.now();
        history(g.call, data.positions, Date.now(), g.past)
          .then(({ rows, errors }) => {
            g.past = rows;
            g.pastAt = Date.now();
            g.pastKey = key;
            g.historyFailed = errors.length > 0;
            g.historyError = errors.slice(0, 3).join(" · ");
          })
          .catch(() => {
            g.historyFailed = true;
            g.historyError = "Dữ liệu lịch sử chưa hợp lệ.";
          })
          .finally(() => {
            g.loading = false;
          });
      }
      check(valid() && g === current && !writing);
      if (g.call.limited?.())
        throw Error(
          "Binance " +
            g.mode +
            " -1003 · Đã đạt giới hạn yêu cầu. Tạm dừng đồng bộ.",
        );
      const { rows, summary, quotes } = g.cached.data;
      const past =
        (rows.map((x) => x.version).join(",") === g.pastKey && g.past) || [];
      for (const r of rows.filter((x) => !x.status)) {
        const cost = past.find(
          (x) =>
            !x.status &&
            x.symbol === r.symbol &&
            x.side === r.side &&
            Math.abs(x.entry - r.entry) < Math.max(1e-10, r.entry * 1e-7),
        );
        r.funding = cost?.funding ?? null;
        r.fees = cost?.fees ?? null;
      }
      return {
        summary,
        otherCount: g.cached.data.otherCount,
        mode: g.mode,
        revision: g.revision,
        quotes,
        orderHistory: (g.past || []).filter((x) => x.fill),
        rows: [
          ...rows,
          ...(g.past || []).filter((x) => x.status === 2 && !x.fill),
        ],
        telegramReady: !!notices?.tradeReady(),
        nonce: g.nonce,
        warning: [
          g.warning,
          g.gtcWarning,
          ...rows
            .filter((p) => p.missing)
            .map((p) => p.symbol + " · " + p.protectionWarning),
          g.cached.data.algos.some(
            (a) =>
              owned(a) &&
              !rows.some((r) => r.status === 0 && r.symbol === a.symbol),
          )
            ? "Còn lệnh điều kiện sau khi đóng. Kiểm tra và hủy trên Binance trước khi mở lại."
            : "",
        ]
          .filter(Boolean)
          .join(" "),
        historyReady: !!g.past && !g.historyFailed && g.pastKey === g.key,
        historyFailed: !!g.historyFailed,
        historyError: g.historyError,
        snapshotAt: g.cached.at,
        historyAt: g.pastAt,
      };
    }
    writing = true;
    try {
      if (maintenance) await maintenance;
      check(valid(), "Phiên đã thay đổi.");
      if (["save", "check", "remove"].includes(cmd)) {
        const { mode, revision } = input;
        check(
          revision === account.selected().revision,
          "Cài đặt đã thay đổi. Mở lại tab Trading.",
        );
        let pair, multi;
        if (cmd !== "remove") {
          pair = account.credentials(mode, input);
          const call = connect(pair, mode);
          multi = await verify(call);
          await snapshot(call, multi);
          check(valid(), "Phiên đã hết hạn.");
          if (cmd === "check") return { ...account.status(), multi };
        }
        if (
          account.selected().mode &&
          store.db
            .prepare(
              "SELECT 1 FROM trading_watch WHERE user_id=? AND id LIKE 'fw-e-%' LIMIT 1",
            )
            .get(store.userId)
        ) {
          const g = active();
          if (queue.pending(g).length) {
            await queue.tick(g);
            check(
              !queue.pending(g).length,
              "Còn Limit GTC đang theo dõi. Hãy chờ khớp hoặc hủy phần chờ trước khi đổi tài khoản.",
            );
          }
        }
        const result = account.commit(mode, pair);
        current?.stream?.stop();
        current = null;
        return { ...result, multi };
      }
      const g = active();
      check(
        ["place", "close", "edit", "cancel"].includes(cmd) &&
          input.mode === g.mode &&
          input.revision === g.revision &&
          input.nonce === g.nonce &&
          input.confirm === g.mode,
        "Tài khoản hoặc lệnh đã thay đổi. Kiểm tra lại.",
      );
      g.nonce = uid();
      const fresh = () => valid() && g === current;
      const multi = await verify(g.call);
      if (cmd === "place" && input.multi !== multi) {
        g.cached = null;
        throw Error("Chế độ tài sản đã thay đổi. Xem lại lệnh trước khi gửi.");
      }
      const state = await snapshot(g.call, multi);
      if (["place", "edit"].includes(cmd)) {
        const sym = cmd === "place" ? input.symbol : input.id;
        check(
          !queue.pending(g).some((j) => j.symbol === sym),
          "Còn Limit GTC đang theo dõi. Chờ đối soát hoặc hủy phần chờ trước khi thao tác.",
        );
      }
      if (cmd === "close")
        check(
          !state.orders.some(
            (x) =>
              x.symbol === input.id && x.clientOrderId?.startsWith("fw-e-"),
          ),
          "Hủy phần Limit còn chờ trước khi đóng để tránh mở lại vị thế.",
        );
      let result;
      try {
        result = await execute(
          g.call,
          input,
          state,
          { ...defaults, ...options.read().values.tradeDefaults },
          fresh,
          (event) => events.record(g, event),
          (job, params, valid) => queue.submit(g, job, params, valid),
        );
        if (cmd === "cancel" && queue.pending(g).length) await queue.tick(g);
        g.warning = "";
      } catch (e) {
        if (
          cmd === "place" &&
          input.type === "Limit" &&
          queue.pending(g).some((x) => x.symbol === input.symbol)
        ) {
          g.gtcWarning = e.message;
        } else
          g.warning = /ĐÃ KHỚP|chưa xác nhận|không rõ kết quả/i.test(e.message)
            ? e.message
            : "";
        throw e;
      } finally {
        g.cached = null;
        g.historyAt = 0;
      }
      return { ok: true, ...result };
    } finally {
      writing = false;
    }
  };
  handle.tick = async () => {
    const selected = () =>
      !writing && account.selected().mode ? active() : null;
    const g = selected();
    if (g) await monitor(g);
    await events.tick(selected);
  };
  return handle;
}
