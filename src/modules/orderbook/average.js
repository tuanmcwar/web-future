import { INTERVAL } from "../../shared/market.js";
import { averageImbalance } from "./book.js";

// Calendar seconds have equal weight, independent of WebSocket message count.
export class DepthAverage {
  start = null;
  last = -1;
  tick(t, data) {
    const start = Math.floor(t / INTERVAL) * INTERVAL;
    let done = null;
    if (this.start !== null && start < this.start) return null;
    if (start !== this.start) {
      if (this.count) {
        const n = this.count;
        done = {
          start: this.start,
          end: this.start + INTERVAL,
          count: n,
          expected: INTERVAL / 1000,
          buy: this.buy / n,
          sell: this.sell / n,
          imb: averageImbalance(this.buy / n, this.sell / n),
          limited: this.limited,
          ...(this.n10
            ? {
                ten: {
                  count: this.n10,
                  buy: this.b10 / this.n10,
                  sell: this.s10 / this.n10,
                  limited: this.l10,
                },
              }
            : {}),
        };
      }
      this.start = start;
      this.n10 = this.b10 = this.s10 = this.l10 = 0;
      this.count = this.buy = this.sell = this.limited = 0;
    }
    const sec = Math.floor(t / 1000);
    if (
      sec > this.last &&
      data &&
      [data.buy.total, data.sell.total, data.imb].every(Number.isFinite)
    ) {
      this.last = sec;
      this.count++;
      const ten = wideTotals(data);
      if (ten) {
        this.n10++;
        this.b10 += ten.buy;
        this.s10 += ten.sell;
        this.l10 += ten.limited;
      }
      this.buy += data.buy.total;
      this.sell += data.sell.total;

      if (data.buy.range < 5 || data.sell.range < 5) this.limited++;
    }
    return done;
  }
}
function wideTotals(data) {
  const w = data.wide;
  if (w?.buy?.total > 0 && w?.sell?.total > 0)
    return {
      buy: w.buy.total,
      sell: w.sell.total,
      limited: Number(w.buy.range < 10 || w.sell.range < 10),
    };
}
export function saveDepth(a, t, store, onAverage) {
  if (t >= a.expires) return false;
  // Count each REST response only once. Discard stale live frames during an outage.
  const data =
    a.data && (a.status === "Live" ? t - a.received < 5000 : t === a.received)
      ? a.data
      : null;
  const done = a.accumulator.tick(t, data);
  let changed = false;
  const slot = Math.floor(t / INTERVAL);
  const snapshot = data && a.slot !== slot;
  if (done && (!snapshot || done.end !== slot * INTERVAL)) {
    changed = !!store.record(a.s, done.end, {
      average: done,
      onlyAverage: true,
    });
  }
  if (snapshot) {
    a.slot = slot;
    const average = done?.end === slot * INTERVAL ? done : null;
    changed =
      !!store.record(a.s, t, { ...data, ten: wideTotals(data), average }) ||
      changed;
  }
  if (done) onAverage?.(a.s, done, t);
  return changed;
}
