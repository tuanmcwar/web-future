export function latestHit(db, s, tag, now = Date.now()) {
  const cut = now - 7 * 86400000;
  if (tag === "BASIS") {
    const row = db
      .prepare(
        "SELECT kind,t,body FROM basis_hits WHERE s=? AND t>? ORDER BY t DESC,kind DESC LIMIT 1",
      )
      .get(s, cut);
    return row && { ...JSON.parse(row.body), kind: row.kind, t: row.t, s };
  }
  if (!/^PUMP( [0-9]+[MHD])?$/.test(tag)) return;
  const frame = tag.slice(5).toLowerCase();
  const row = db
    .prepare(
      "SELECT frame,t,body FROM price_hits WHERE s=? AND t>? AND (?='' OR frame=?) ORDER BY t DESC LIMIT 1",
    )
    .get(s, cut, frame, frame);
  return (
    row && {
      ...JSON.parse(row.body),
      kind: "price",
      frame: row.frame,
      t: row.t,
      s,
    }
  );
}
