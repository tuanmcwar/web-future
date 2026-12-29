import { pairAt } from "../search/scan.js";
import {
  ratioRequest,
  sources,
  cooldown,
} from "../../exchanges/binance/ratio-api.js";
import { frames } from "../../shared/frames.js";
import { WEEK } from "./metrics.js";

// Use the same timestamp as the Long/Short detail view. Never substitute a
// newer snapshot when Binance publishes one of the three series late.
export async function readSnapshot(
  { s, t, frame },
  previous,
  get = ratioRequest,
) {
  const q = new URLSearchParams({
    symbol: s,
    period: frame,
    startTime: t - frames[frame],
    endTime: t,
    limit: 3,
  });
  return Promise.all(
    sources.map(async (source, i) => {
      if (previous?.[i]) return previous[i];
      try {
        const list = await get("futures/data/" + source + "?" + q);
        return pairAt(list, s, t);
      } catch {
        return null;
      }
    }),
  );
}

export function ratioQueue(db, notify, get = ratioRequest, now = Date.now) {
  const jobs = new Map(),
    failed = new Map();
  let running = false;
  const find = db.prepare(
    "SELECT body FROM price_hits WHERE s=? AND frame=? AND t=?",
  );
  const save = db.prepare(
    "UPDATE price_hits SET body=json_set(body,'$.ratios',json(?)) WHERE s=? AND frame=? AND t=?",
  );
  function add({ s, t, frame, ratios }, live = false) {
    if (
      !s ||
      !Object.hasOwn(frames, frame) ||
      t <= now() - WEEK ||
      t > now() ||
      (ratios?.length === 3 && ratios.every(Boolean))
    )
      return;
    const key = s + ":" + frame + ":" + t;
    if (jobs.has(key) || failed.get(key) > now()) return;
    jobs.set(key, { key, s, t, frame, live, attempt: 0, due: 0 });
  }
  async function tick() {
    if (running || cooldown() > now()) return;
    let job;
    for (const item of jobs.values()) {
      if (item.due > now()) continue;
      if (!job || (item.live && !job.live)) job = item;
      if (job.live) break;
    }
    if (!job) return;
    running = true;
    const { key, s, t, frame } = job;
    try {
      const row = find.get(s, frame, t);
      if (!row || t <= now() - WEEK) {
        jobs.delete(key);
        return;
      }
      const prev = JSON.parse(row.body).ratios;
      const values = await readSnapshot(job, prev, get);
      if (
        values.some(Boolean) &&
        JSON.stringify(prev) !== JSON.stringify(values)
      ) {
        if (save.run(JSON.stringify(values), s, frame, t).changes)
          notify({ s, frame, t, ratios: values });
      }
      const delays = now() - t < 600000 ? [5000, 15000, 45000, 90000] : [30000];
      if (values.every(Boolean)) jobs.delete(key);
      else if (job.attempt < delays.length)
        job.due = now() + delays[job.attempt++];
      else {
        jobs.delete(key);
        for (const [id, until] of failed) if (until <= now()) failed.delete(id);
        failed.set(key, now() + 1800000);
      }
    } finally {
      running = false;
    }
  }
  return { add, tick };
}

// Attach the newest alert for each distinct PUMP timeframe, even when
// it is still missing data. An earlier badge must never leak into a new hit.
export function attachPumpData(db, coins, now = Date.now()) {
  const latest = db.prepare(
    "SELECT t,frame,json_extract(body,'$.ratios') vals FROM price_hits WHERE s=? AND t>? AND (?='' OR frame=?) ORDER BY t DESC,frame LIMIT 1",
  );
  for (const c of coins) {
    for (const tag of c.tags) {
      if (!/^PUMP( |$)/.test(tag)) continue;
      const frame = tag.slice(5).toLowerCase();
      const row = latest.get(c.s, now - WEEK, frame, frame);
      if (row)
        (c.pumps ??= {})[tag] = {
          s: c.s,
          t: row.t,
          frame: row.frame,
          ratios: JSON.parse(row.vals),
        };
    }
  }
  return coins;
}
