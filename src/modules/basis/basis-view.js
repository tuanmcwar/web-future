// Offset is the number of newer candles hidden to the right.
export function viewport(total, view) {
  const count = Math.min(total, 100, Math.max(3, Math.round(view.count)));
  const offset = Math.max(
    0,
    Math.min(Math.min(total, 100) - count, Math.round(view.offset)),
  );
  return { count, offset };
}
export function gesture(total, view, ratio, from, to = from) {
  const { count, offset } = viewport(total, view);
  const size = viewport(total, { count: count * ratio, offset: 0 }).count;
  const anchor = offset + (1 - from) * (count - 1);
  return viewport(total, {
    count: size,
    offset: anchor - (1 - to) * (size - 1),
  });
}
export function labels(rows, width, priority) {
  const n = rows.length;
  const gap = Math.max(
    n <= 20 ? 1 : n <= 40 ? 2 : n <= 60 ? 3 : 5,
    Math.ceil((56 * (n - 1)) / width),
  );
  const used = new Set();
  function add(j) {
    if (![...used].some((k) => Math.abs(k - j) < gap)) used.add(j);
  }
  rows.forEach((x, j) => {
    if (x.t === priority) add(j);
  });
  for (let j = n - 1; j >= 0; j -= gap) add(j);
  return used;
}
// Lay out signal labels first. Ordinary labels can give up a slot to avoid collisions.
export function placeLabels(points, ticks, height) {
  const slots = new Map(),
    placed = [];
  const order = points
    .map((_, k) => k)
    .filter((k) => points[k].required || ticks.has(k));
  order.sort((a, b) => Number(points[b].required) - Number(points[a].required));
  for (const k of order) {
    const { x, top, bottom, required } = points[k];
    const target = bottom - top > 48 ? (top + bottom) / 2 : top - 12;
    const neighbors = placed.filter((p) => Math.abs(p.x - x) < 56);
    const candidates = [target, bottom + 19, top - 12];
    for (let d = 16; d < height; d += 16)
      candidates.push(target - d, target + d);
    const valid = candidates.filter((y) => y >= 41 && y <= height - 36);
    let y = valid.find((y) => neighbors.every((p) => Math.abs(y - p.y) >= 15));
    if (y == null && !required) continue;
    if (y == null)
      y =
        valid.find((y) => neighbors.every((p) => Math.abs(y - p.y) >= 11)) ??
        Math.max(41, Math.min(height - 36, target));
    placed.push({ x, y });
    slots.set(k, y);
  }
  return slots;
}
