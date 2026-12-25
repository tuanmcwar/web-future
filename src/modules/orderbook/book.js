export class Book {
  constructor(snapshot) {
    this.id = snapshot.lastUpdateId;
    this.ready = false;
    this.b = new Map();
    this.a = new Map();
    this.set(this.b, snapshot.bids);
    this.set(this.a, snapshot.asks);
    this.low = Math.min(...this.b.keys());
    this.high = Math.max(...this.a.keys());
  }
  set(map, levels) {
    for (const [p, q] of levels) +q ? map.set(+p, +q) : map.delete(+p);
  }
  update(e) {
    if (e.u < this.id || (this.ready && e.u === this.id)) return;
    if (this.ready ? e.pu !== this.id : e.U > this.id)
      throw Error("Mất đồng bộ");
    this.set(this.b, e.b);
    this.set(this.a, e.a);
    this.id = e.u;
    this.ready = true;
  }
  read(totalsOnly = false) {
    let bid = 0,
      ask = Infinity;
    for (let p of this.b.keys()) if (p > bid) bid = p;
    for (let p of this.a.keys()) if (p < ask) ask = p;
    if (
      !bid ||
      !isFinite(ask) ||
      bid >= ask ||
      bid < this.low ||
      ask > this.high
    )
      throw Error("Sổ lệnh chưa hợp lệ");
    const mid = (bid + ask) / 2;
    const side = (map, dir, edge) => {
      const coverage = Math.max(
        0,
        +((dir * 100 * (edge - mid)) / mid).toFixed(9),
      );
      const group = (limit) => ({
        total: 0,
        walls: [],
        range: Math.min(limit, coverage),
      });
      const narrow = group(5),
        wide = group(10);
      function include(group, p, q, d) {
        const v = p * q;
        group.total += v;
        if (totalsOnly) return;
        const list = group.walls;
        if (list.length === 10 && list[9].v >= v) return;
        const w = { p, q, v, d };
        let i = list.length;
        while (i > 0 && list[i - 1].v < v) {
          list[i] = list[i - 1];
          i--;
        }
        list[i] = w;
        if (list.length > 10) list.pop();
      }
      for (const [p, q] of map) {
        const d = (100 * (p - mid)) / mid;
        if (dir * d > 10 + 1e-9 || dir * (p - edge) > 0) continue;
        if (!totalsOnly) include(wide, p, q, d);
        if (dir * d <= 5 + 1e-9) include(narrow, p, q, d);
      }
      return [narrow, wide];
    };
    const [buy, buy10] = side(this.b, -1, this.low),
      [sell, sell10] = side(this.a, 1, this.high);
    const sum = buy.total + sell.total;
    const pct = sum ? (100 * buy.total) / sum : null;
    return {
      mid,
      buy,
      sell,
      wide: { mid, buy: buy10, sell: sell10 },
      pct,
      imb: averageImbalance(buy.total, sell.total),
    };
  }
}
export function averageImbalance(buy, sell) {
  return Number.isFinite(buy) &&
    Number.isFinite(sell) &&
    Math.min(buy, sell) > 0
    ? (100 * (buy - sell)) / Math.min(buy, sell)
    : null;
}
