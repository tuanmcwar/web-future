import { INTERVAL } from "../../shared/market.js";
import { groupOf } from "./layout.js";

export function watchTags(node) {
  if (!node) return [];
  const groups = new Set(node.data?.tags?.map(groupOf));
  const tags = ["BASIS", "PUMP"].filter((tag) => groups.has(tag));
  return tags.length ? tags : ["MANUAL"];
}

export function reportTags(db, symbol, rows) {
  if (!rows.length) return rows;
  const slot = (t) => Math.floor(t / INTERVAL);
  const from = slot(rows.at(-1).t) * INTERVAL,
    to = (slot(rows[0].t) + 1) * INTERVAL;
  const signals = db
    .prepare(
      `
    SELECT kind,t,'15M' AS frame FROM basis_hits WHERE s=? AND t>=? AND t<?
    UNION ALL SELECT 'price',t,frame FROM price_hits WHERE s=? AND t>=? AND t<?
    UNION ALL SELECT 'ob',t,'15M' FROM ob_hits WHERE s=? AND t>=? AND t<?
      AND coalesce(json_extract(body,'$.muted'),0)=0
    UNION ALL SELECT 'depth',t,'15M' FROM depth_hits WHERE s=? AND t>=? AND t<?
    ORDER BY t,kind,frame
  `,
    )
    .all(...Array(4).fill([symbol, from, to]).flat());
  const names = {
    recovery: "BASIS",
    pump: "BASIS PUMP",
    ob: "OB BASIS",
    price: "PUMP",
    depth: "ORDER BOOK",
  };
  return rows.map((row) => {
    const tags = new Map();
    for (const { kind, t, frame } of signals) {
      if (slot(row.t) !== slot(t) || !Object.hasOwn(names, kind)) continue;
      tags.set(names[kind] + " " + frame.toUpperCase(), kind);
    }
    return { ...row, reports: [...tags] };
  });
}
