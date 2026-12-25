import React, { useState, useEffect } from "react";
import { defaults, titles } from "./notice-options.js";

function Toast({ item, dismiss, jump }) {
  const d = item.display;
  const [hover, setHover] = useState(false);
  const paused = d.pause && hover;
  const color = d.colors[item.kind];
  return (
    <div
      style={{ borderLeftColor: color, opacity: d.opacity / 100 }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <button
        type="button"
        disabled={!item.preview && !d.jump}
        onClick={() => {
          dismiss();
          if (!item.preview && d.jump) jump(item);
        }}
      >
        <strong>
          {item.preview ? "Mẫu · " : ""}
          {titles[item.kind]} · {item.frame}
        </strong>
        <span>
          {item.symbols.length} coin ·{" "}
          {new Date(item.t + 25200000).toISOString().slice(11, 16)} VN
        </span>
        {d.symbols && (
          <span>
            {item.symbols.slice(0, 3).join(" · ")}
            {item.symbols.length > 3 ? " +" + (item.symbols.length - 3) : ""}
          </span>
        )}
      </button>
      <button aria-label="Đóng thông báo" onClick={dismiss}>
        ×
      </button>
      {d.duration > 0 && (
        <i
          key={item.symbols.length}
          className="notice-progress"
          style={{
            background: color,
            animationDuration: d.duration + "s",
            animationPlayState: paused ? "paused" : "running",
          }}
          onAnimationEnd={dismiss}
        />
      )}
    </div>
  );
}
export function Toasts({ jump }) {
  const [items, set] = useState([]);
  useEffect(() => {
    function incoming(e) {
      if (document.hidden) return;
      set((existing) => {
        const queue = e.detail[0]?.preview
          ? []
          : [...existing.filter((i) => !i.preview)];
        for (const item of e.detail) {
          const display = item.display || defaults;
          for (const symbol of item.symbols.split(",")) {
            const id = [
              item.preview ? "sample" : "live",
              item.kind,
              item.t,
              item.frame,
              display.group ? "" : symbol,
            ].join("-");
            const index = queue.findIndex((i) => i.id === id);
            if (index === -1)
              queue.push({ ...item, id, display, symbols: [symbol] });
            else if (!queue[index].symbols.includes(symbol))
              queue[index] = {
                ...queue[index],
                symbols: [...queue[index].symbols, symbol],
              };
          }
        }
        return e.detail[0]?.preview
          ? [
              ...queue.slice(0, queue[0].display.limit),
              ...existing.filter((i) => !i.preview),
            ]
          : queue;
      });
    }
    const clear = () => set((v) => v.filter((i) => !i.preview));
    window.addEventListener("notices", incoming);
    window.addEventListener("endPreview", clear);
    return () => {
      window.removeEventListener("notices", incoming);
      window.removeEventListener("endPreview", clear);
    };
  }, []);
  if (!items.length) return null;
  const d = items[0].display;
  const [vertical, horizontal] = d.position.split("-");
  return (
    <div
      className={"notice-stack " + d.size}
      style={{ [vertical]: 16, [horizontal]: 16 }}
      aria-live="polite"
    >
      {items[0].preview && (
        <button
          type="button"
          className="clear-samples"
          onClick={() => set((v) => v.filter((i) => !i.preview))}
        >
          Đóng tất cả mẫu ×
        </button>
      )}
      {items
        .filter((i) => !!i.preview === !!items[0].preview)
        .slice(0, d.limit)
        .map((i) => (
          <Toast
            key={i.id}
            item={i}
            jump={jump}
            dismiss={() => set((v) => v.filter((x) => x.id !== i.id))}
          />
        ))}
    </div>
  );
}
