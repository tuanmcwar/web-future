// Traverse from the known current position back to flat. Never assume a partial
// opening at the left edge of the history window is a complete position.
export function cycles(symbol, current, trades, income) {
  const result = [];
  let size = current,
    group = [],
    open = current !== 0;
  for (const t of [...trades].reverse()) {
    const qty = +t.qty,
      delta = t.side === "BUY" ? qty : -qty;
    if (
      !(qty > 0) ||
      !Number.isFinite(delta) ||
      !(+t.price > 0) ||
      !Number.isSafeInteger(t.time)
    )
      break;
    const before = Number((size - delta).toFixed(12));
    if (size * before < 0) break;
    group.push(t);
    size = before;
    if (size !== 0) continue;
    const first = t.time,
      last = open ? Infinity : group[0].time;
    const side = t.side === "BUY" ? "LONG" : "SHORT";
    const entry = group.filter((x) => x.side === t.side),
      exit = group.filter((x) => x.side !== t.side);
    const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
    const avg = (a) => sum(a, (x) => x.qty * x.price) / sum(a, (x) => +x.qty);
    const costs = open ? entry : group;
    const rates = income.filter(
      (x) =>
        x.symbol === symbol &&
        x.incomeType === "FUNDING_FEE" &&
        x.time >= first &&
        x.time <= last,
    );
    result.push({
      id: symbol + "-" + t.id,
      symbol,
      side,
      status: open ? 0 : 2,
      reason: "manual",
      filledAt: first,
      closedAt: open ? null : last,
      qty: sum(entry, (x) => +x.qty),
      entry: avg(entry),
      exit: open ? null : avg(exit),
      pnl: open ? null : sum(group, (x) => +x.realizedPnl),
      fees: costs.every((x) => x.commissionAsset === "USDT")
        ? sum(costs, (x) => +x.commission)
        : null,
      funding: rates.every(
        (x) => x.asset === "USDT" && x.time !== first && x.time !== last,
      )
        ? sum(rates, (x) => +x.income)
        : null,
    });
    open = false;
    group = [];
  }
  return result;
}
export async function history(call, positions, now) {
  const window = { startTime: now - 6 * 86400000, endTime: now, limit: 1000 };
  const income = await call("v1/income", window);
  if (!Array.isArray(income) || income.length >= 1000)
    throw Error("Lịch sử quá dài.");
  const symbols = [
    ...new Set(
      [...positions, ...income]
        .map((x) => x.symbol)
        .filter((x) => x?.endsWith("USDT")),
    ),
  ];
  const rows = [];
  for (const symbol of symbols.slice(0, 12)) {
    const fills = await call("v1/userTrades", { ...window, symbol });
    if (!Array.isArray(fills) || fills.length >= 1000)
      throw Error("Quá nhiều lượt khớp.");
    for (const t of fills)
      rows.push({
        fill: true,
        id: symbol + "-fill-" + t.id,
        symbol,
        status: 2,
        label: "Khớp #" + t.orderId,
        filledAt: t.time,
        side: t.side,
        qty: +t.qty,
        entry: +t.price,
        pnl: +t.realizedPnl,
        fees: t.commissionAsset === "USDT" ? +t.commission : null,
      });
    rows.push(
      ...cycles(
        symbol,
        Number(positions.find((x) => x.symbol === symbol)?.positionAmt || 0),
        fills,
        income,
      ),
    );
  }
  return rows.sort((a, b) => b.filledAt - a.filledAt);
}
