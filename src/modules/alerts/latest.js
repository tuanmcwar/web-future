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

// PUMP snapshots belong to the original symbol, close time and source frame.
export function chartSignals(db, s, now = Date.now()) {
  const cut = now - 7 * 86400000;
  return db
    .prepare(
      `
    SELECT kind,t,'15m' AS frame,NULL AS ratios FROM basis_hits WHERE s=? AND t>? AND kind IN ('recovery','pump')
    UNION ALL SELECT 'price',t,frame,json_extract(body,'$.ratios') FROM price_hits WHERE s=? AND t>?
    UNION ALL SELECT 'ob',t,'15m',NULL FROM ob_hits WHERE s=? AND t>? AND coalesce(json_extract(body,'$.muted'),0)=0
    ORDER BY t DESC,kind,frame
  `,
    )
    .all(s, cut, s, cut, s, cut)
    .map(({ ratios, ...row }) =>
      ratios ? { ...row, ratios: JSON.parse(ratios) } : row,
    );
}

export function bookContext(db, s, now = Date.now()) {
  const coin = db
    .prepare("SELECT 1 FROM coins WHERE s=? AND expires>?")
    .get(s, now);
  if (!coin) return null;
  const tags = db
    .prepare("SELECT tag FROM coin_tags WHERE s=?")
    .all(s)
    .map((r) => r.tag);
  const frames = tags
    .filter((v) => /^PUMP( |$)/.test(v))
    .map((v) => v.slice(5).toLowerCase());
  const basis = tags.includes("BASIS"),
    pump = frames.length > 0;
  const paused = db.prepare("SELECT t,body FROM ob_pause WHERE s=?").get(s);
  const candidates = [];
  if (paused)
    candidates.push({ ...JSON.parse(paused.body), kind: "ob", t: paused.t, s });
  if (basis) candidates.push(latestHit(db, s, "BASIS", now));
  if (pump)
    for (const frame of frames)
      candidates.push(
        latestHit(db, s, frame ? "PUMP " + frame.toUpperCase() : "PUMP", now),
      );
  const hit = candidates.filter(Boolean).sort((a, b) => b.t - a.t)[0];
  const trigger =
    JSON.parse(
      db.prepare("SELECT body FROM basis_settings WHERE kind='recovery'").get()
        ?.body || "{}",
    ).trigger ?? -2;
  return {
    ...hit,
    s,
    kind: hit?.kind ?? "book",
    t: hit?.t ?? 0,
    book: true,
    plain: !basis && !pump && !paused,
    basis,
    pump,
    orderbook: !!paused,
    trigger,
  };
}
