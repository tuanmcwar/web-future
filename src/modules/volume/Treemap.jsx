import React from "react";
import { usd, pct, tone, logo, sum } from "./display.jsx";

function Tree({ items, w = 1, h = 1, hover, set }) {
  if (!items.length) return null;
  if (items.length === 1) {
    const r = items[0];
    return (
      <div
        className={
          "vtile " + tone(r.delta) + (hover === r.id ? " vactive" : "")
        }
        onMouseEnter={() => set(r.id)}
        onMouseLeave={() => set(null)}
        title={
          r.name +
          " · " +
          usd(r.value) +
          " · " +
          r.share +
          "% · " +
          pct(r.delta)
        }
      >
        <div>
          <strong>
            {logo(r)}
            <span>{r.name}</span>
          </strong>
          <b>{usd(r.value)}</b>
          <small>
            {r.share}% · {pct(r.delta, 1)}
          </small>
        </div>
      </div>
    );
  }
  let k = 1,
    total = sum(items);
  while (k < items.length - 1 && sum(items.slice(0, k)) < total * 0.42) k++;
  const a = items.slice(0, k),
    fraction = sum(a) / total,
    wide = w >= h;
  return (
    <div className="vbranch" style={{ flexDirection: wide ? "row" : "column" }}>
      {[a, items.slice(k)].map((list, i) => {
        const f = i ? 1 - fraction : fraction;
        return (
          <div key={i} style={{ flex: f + " 1 0", minWidth: 0, minHeight: 0 }}>
            <Tree
              items={list}
              w={wide ? w * f : w}
              h={wide ? h : h * f}
              hover={hover}
              set={set}
            />
          </div>
        );
      })}
    </div>
  );
}

export { Tree };
