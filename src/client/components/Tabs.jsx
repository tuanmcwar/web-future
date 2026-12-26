import React from "react";

export function Tabs({
  items,
  value,
  change,
  label,
  width = 90,
  controls,
  group = "",
}) {
  const entries = Array.isArray(items)
    ? items.map((name, i) => [i, name])
    : Object.entries(items);
  const index = entries.findIndex(([id]) => id === value);
  function pick(i, el) {
    change(entries[i][0]);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  return (
    <div
      className={"tab-strip " + group}
      role="tablist"
      aria-label={label}
      style={{
        "--count": entries.length,
        "--active": Math.max(0, index),
        "--cell": width + "px",
      }}
    >
      {entries.map(([id, name], i) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={index === i}
          tabIndex={index === i ? 0 : -1}
          id={controls ? controls + "-" + id : undefined}
          aria-controls={controls}
          onClick={(e) => pick(i, e.currentTarget)}
          onKeyDown={(e) => {
            const n = entries.length;
            const dest = {
              ArrowLeft: (i + n - 1) % n,
              ArrowRight: (i + 1) % n,
              Home: 0,
              End: n - 1,
            }[e.key];
            if (!Number.isInteger(dest)) return;
            e.preventDefault();
            pick(dest, e.currentTarget.parentElement.children[dest]);
          }}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
