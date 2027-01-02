import { pumpScore } from "../../shared/pump-score.js";
import { signalIndex } from "./chart-values.js";
export const types = {
  recovery: ["Basis", "#60caff"],
  ob: ["OB Basis", "#ffffff"],
  price: ["PUMP", "#50dbac"],
  pump: ["Basis Pump", "#c798ff"],
};
export function initialFilters(kind) {
  return {
    recovery: kind === "recovery" || kind === "price",
    ob: kind === "recovery" || kind === "ob",
    price: kind === "price",
    pump: kind === "pump",
  };
}
export function groupSignals(rows, filters) {
  const groups = new Map();
  for (const { kind, frame, t, ratios } of rows) {
    if (!filters[kind] || !Object.hasOwn(types, kind)) continue;
    const [name, color] = types[kind];
    const label = name + " " + (kind === "price" ? frame.toUpperCase() : "15m");
    if (!groups.has(t)) groups.set(t, new Map());
    const score = kind === "price" ? pumpScore(ratios) : null;
    groups.get(t).set(label, score ? [label, color, score] : [label, color]);
  }
  return [...groups].map(([t, labels]) => ({
    t,
    labels: [...labels.values()],
  }));
}

// One path per timestamp. Coincident signals share the same x and alternate colors.
export function markerLayer(host, scale, step, hit, stamp, maxLanes = 5) {
  let signals = [],
    cacheKey = "",
    positions = [],
    nodes = new Map();
  function set(groups) {
    signals = groups;
    cacheKey = "";
    for (const n of nodes.values()) n.remove();
    nodes.clear();
  }
  function make(row) {
    const el = document.createElement("div");
    el.className = "price-marker";
    el.dataset.time = row.t;
    const colors = [...new Set(row.labels.map(([, color]) => color))];
    el.style.setProperty(
      "--dashes",
      "repeating-linear-gradient(to bottom," +
        colors
          .flatMap((c, i) => [
            c + " " + i * 7 + "px " + (i * 7 + 4) + "px",
            "transparent " + (i * 7 + 4) + "px " + (i * 7 + 7) + "px",
          ])
          .join(",") +
        ")",
    );
    for (const [name, color, score] of row.labels) {
      const b = document.createElement("b");
      b.textContent = name;
      b.style.setProperty("--tone", color);
      if (score) {
        const badge = document.createElement("em");
        badge.className = "pump-score " + score.side;
        badge.textContent = score.count + "/3";
        b.className = "pump-pair";
        b.append(badge);
      }
      el.append(b);
    }
    const time = document.createElement("span");
    time.textContent = stamp(row.t / 1000);
    time.style.setProperty("--tone", colors[0]);
    el.append(time);
    host.append(el);
    nodes.set(row.t, el);
    return el;
  }
  function draw(bars) {
    const key = bars[0].time + ":" + bars.at(-1).time + ":" + bars.length;
    if (cacheKey !== key) {
      positions = signals
        .map((row) => ({ ...row, idx: signalIndex(bars, row.t, step) }))
        .filter((r) => r.idx != null);
      positions.sort(
        (a, b) => Number(b.t === hit.t) - Number(a.t === hit.t) || b.t - a.t,
      );
      cacheKey = key;
    }
    const width = scale.width(),
      bottom = scale.height();
    const lanes = Math.max(
      1,
      Math.min(maxLanes, Math.floor((host.clientHeight - bottom) / 78)),
    );
    const used = Array.from({ length: lanes }, () => []),
      times = used.map(() => []),
      visible = new Set();
    function place(label, x, tracks, w, edge) {
      const start = Math.max(
        1,
        Math.min(width - w - 2, x + w + 6 <= width ? x + 5 : x - w - 5),
      );
      const i = tracks.findIndex((lane) =>
        lane.every(([a, b]) => start + w + 3 <= a || start >= b + 3),
      );
      label.hidden = i < 0;
      if (i < 0) return;
      tracks[i].push([start, start + w]);
      label.style.left = start - x + "px";
      label.style[edge] = 5 + 27 * i + "px";
    }
    for (const row of positions) {
      const i = Math.floor(row.idx),
        a = scale.logicalToCoordinate(i);
      if (a == null) continue;
      const x =
        a + (row.idx - i) * ((scale.logicalToCoordinate(i + 1) ?? a) - a);
      if (x < 0 || x > width) continue;
      visible.add(row.t);
      const el = nodes.get(row.t) || make(row);
      el.style.left = x + "px";
      el.style.bottom = bottom + "px";
      row.labels.forEach(([title, , score], j) =>
        place(
          el.children[j],
          x,
          used,
          score ? 130 : title.length > 12 ? 126 : 98,
          "top",
        ),
      );
      place(el.lastChild, x, times, 94, "bottom");
    }
    for (const [t, el] of nodes)
      if (!visible.has(t)) {
        el.remove();
        nodes.delete(t);
      }
  }
  return { draw, set };
}
