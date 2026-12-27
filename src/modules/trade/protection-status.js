// Read-only reconciliation. Recognising a leg never gives the app permission to cancel it.
const yes = (value) => value === true || value === "true";
export const owned = (x) => /^fw-(sl|tp)-[a-f0-9]+$/.test(x.clientAlgoId);
export function protectionStatus(p, algos, orders) {
  const result = { legs: { tp: [], sl: [] }, external: false };
  const exit = p.side === "LONG" ? "SELL" : "BUY";
  const seen = new Set();
  let uncertain = false;
  for (const a of [...algos, ...orders]) {
    if (
      a.symbol !== p.symbol ||
      a.side !== exit ||
      (a.positionSide && a.positionSide !== "BOTH") ||
      !["NEW", "PARTIALLY_FILLED"].includes(a.algoStatus ?? a.status ?? "NEW")
    )
      continue;
    const close = yes(a.closePosition);
    if (!close && !yes(a.reduceOnly)) continue;
    const type = a.orderType || a.type;
    const price = +(type === "LIMIT" ? a.price : a.triggerPrice || a.stopPrice);
    const k = ["TAKE_PROFIT", "TAKE_PROFIT_MARKET"].includes(type)
      ? "tp"
      : ["STOP", "STOP_MARKET"].includes(type)
        ? "sl"
        : type === "LIMIT" &&
            (exit === "SELL" ? price > p.entry : price < p.entry)
          ? "tp"
          : null;
    if (!k) {
      uncertain = true;
      continue;
    }
    const qty = close
      ? p.qty
      : +(a.origQty ?? a.quantity) - +(a.executedQty ?? 0);
    if (!(price > 0 && qty > 0 && Number.isFinite(price + qty))) {
      uncertain = true;
      continue;
    }
    const id =
      a.actualOrderId && +a.actualOrderId > 0
        ? "o" + a.actualOrderId
        : a.orderId
          ? "o" + a.orderId
          : a.algoId
            ? "a" + a.algoId
            : a.clientAlgoId || a.clientOrderId;
    if (id && seen.has(id)) continue;
    if (id) seen.add(id);
    const external = !owned(a);
    result.external ||= external;
    result.legs[k].push({
      price,
      qty,
      external,
      type: type.endsWith("MARKET") ? "Market" : "Limit",
      workingType: a.workingType,
    });
  }
  const issues = [];
  for (const k of ["tp", "sl"]) {
    const list = result.legs[k];
    const label = k.toUpperCase();
    const first = list[0];
    result[k] = first?.price ?? "";
    result[k + "Type"] = first?.type ?? "Market";
    result[k + "Pct"] = first ? Math.abs(first.price / p.entry - 1) * 100 : "";
    if (!first)
      issues.push(uncertain ? "Chưa xác minh " + label : "Thiếu " + label);
    else if (list.reduce((v, a) => v + a.qty, 0) < p.qty * (1 - 1e-10))
      issues.push(label + " chưa đủ khối lượng");
  }
  result.missing = issues.length > 0;
  result.protectionWarning = issues.join(" · ");
  return result;
}
