import React, { useLayoutEffect, useRef } from "react";

// All pages are one-based here. Only scroll the button strip, never the drawer.
export function Pagination({ page, pages, go, busy = false }) {
  const strip = useRef(null);
  useLayoutEffect(() => {
    const bar = strip.current;
    if (!bar) return;
    const reveal = () => {
      const current = bar.querySelector('[aria-current="page"]');
      if (!current) return;
      const width = bar.clientWidth;
      if (page === 1) bar.scrollLeft = 0;
      else if (page === pages) bar.scrollLeft = bar.scrollWidth - width;
      else if (
        current.offsetLeft < bar.scrollLeft ||
        current.offsetLeft + current.offsetWidth > bar.scrollLeft + width
      )
        bar.scrollLeft = current.offsetLeft - (width - current.offsetWidth) / 2;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [page, pages]);

  if (!pages) return null;
  const first = busy || page <= 1;
  const last = busy || page >= pages;
  return (
    <div
      ref={strip}
      className="page-strip"
      role="navigation"
      aria-label={`Phân trang, trang ${page} trên ${pages}`}
      aria-busy={busy}
    >
      <button type="button" disabled={first} onClick={() => go(1)}>
        «  Trang đầu
      </button>
      <button type="button" disabled={first} onClick={() => go(page - 1)}>
        ‹  Trước
      </button>
      {Array.from({ length: pages }, (_, i) => {
        const n = i + 1;
        return (
          <button
            type="button"
            className="page-number"
            key={n}
            aria-label={`Trang ${n}`}
            aria-current={n === page ? "page" : undefined}
            disabled={busy}
            onClick={() => n !== page && go(n)}
          >
            {n}
          </button>
        );
      })}
      <button type="button" disabled={last} onClick={() => go(page + 1)}>
        Sau  ›
      </button>
      <button type="button" disabled={last} onClick={() => go(pages)}>
        Cuối cùng  »
      </button>
    </div>
  );
}
