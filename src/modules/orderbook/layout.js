export const groupOf = (tag) =>
  tag === "BASIS" ? "BASIS" : /^PUMP(?: |$)/.test(tag) ? "PUMP" : null;
export function arrange(coins) {
  const grouped = coins.map((c) => ({
    ...c,
    zone: c.tags?.map(groupOf).find(Boolean) || "MANUAL",
  }));
  const counts = { BASIS: 0, PUMP: 0, MANUAL: 0 };
  for (const c of grouped) counts[c.zone]++;
  const manualCols = Math.max(1, Math.ceil(counts.MANUAL / 3));
  const width = Math.max(
    Math.max(1920, 1280 * (manualCols % 2 ? manualCols : manualCols + 1)),
    (382 * Math.ceil(Math.max(counts.BASIS, counts.PUMP) / 3) + 144) / 0.35,
  );
  const taken = grouped.filter((c) => c.pinned);
  const next = { BASIS: 0, PUMP: 0, MANUAL: 0 };
  for (const c of grouped) {
    if (c.pinned) continue;
    do {
      const i = next[c.zone]++,
        col = Math.floor(i / 3);
      const d = width * 0.15 + 18 + col * 382;
      c.x =
        c.zone === "BASIS"
          ? -344 - d
          : c.zone === "PUMP"
            ? d
            : (col % 2 ? 1 : -1) * Math.ceil(col / 2) * 382 - 172;
      c.y = -165 + [0, -408, 408][i % 3];
    } while (
      taken.some((p) => Math.abs(p.x - c.x) < 360 && Math.abs(p.y - c.y) < 395)
    );
    taken.push(c);
  }
  return grouped.map((c) => ({ ...c, boardWidth: width }));
}
