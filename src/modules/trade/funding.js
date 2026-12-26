import { binanceJson } from "../../exchanges/binance/rest.js";
import { settle } from "./costs.js";

async function history(symbol, start, end) {
  const params = new URLSearchParams({
    symbol,
    startTime: start,
    endTime: end,
    limit: 1000,
  });
  return binanceJson(
    "fapi/v1/fundingRate?" + params,
    AbortSignal.timeout(8000),
  );
}
// Only settled rates affect cash. Never wait for history in the order matching loop.
export function reconciler(db, userId, quote, clock, read = history) {
  const candidates = db.prepare(
    "SELECT body FROM paper_orders WHERE user_id=? AND (state=0 OR (state=2 AND json_extract(body,'$.fundingDue')<=json_extract(body,'$.closedAt')))",
  );
  const one = db.prepare(
    "SELECT body FROM paper_orders WHERE user_id=? AND id=?",
  );
  const update = db.prepare(
    "UPDATE paper_orders SET body=? WHERE user_id=? AND id=?",
  );
  const retry = new Map();
  let busy = false;
  return async function reconcile() {
    if (busy) return;
    busy = true;
    try {
      const now = clock();
      for (const { body } of candidates.all(userId)) {
        const p = JSON.parse(body);
        const end = p.closedAt ?? now;
        if (!p.filledAt || p.fundingDue > end || (retry.get(p.id) || 0) > now)
          continue;
        const start = (p.fundingCursor ?? p.filledAt) + 1;
        if (start > end) continue;
        retry.set(p.id, now + 30000);
        const rows = await read(p.symbol, start, end);
        if (!Array.isArray(rows)) throw Error("Thiếu lịch sử Funding");
        const current = JSON.parse(one.get(userId, p.id).body);
        if (current.fundingCursor !== p.fundingCursor) continue;
        const result = settle(current, rows, end);
        const q = quote(p.symbol);
        const full = rows.length === 1000;
        if (
          p.fundingDue != null &&
          result.fundingCursor < p.fundingDue &&
          !full
        )
          continue;
        Object.assign(current, result);
        if (full) current.fundingDue = result.fundingCursor + 1;
        else if (current.closedAt && current.closedAt <= end)
          current.fundingDue = null;
        else
          current.fundingDue =
            q?.nextFundingTime > end ? q.nextFundingTime : end + 60000;
        update.run(JSON.stringify(current), userId, p.id);
        retry.delete(p.id);
        break;
      }
    } finally {
      busy = false;
    }
  };
}
