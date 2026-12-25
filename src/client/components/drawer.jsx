import { preferences } from "../preferences.js";
import React, { useState, useRef, useLayoutEffect } from "react";

export default function Drawer({
  panel,
  children,
  onBackdrop,
  className = "",
  ...props
}) {
  // Preserve the Order Book width. The other drawers remember extra space
  // from the rail so their left edge moves with it.
  const book = panel === "book";
  const key = (book ? "detail-width.v2." : "detail-inset.v1.") + panel;
  const base = 0;
  const [size, set] = useState(() => {
    try {
      const raw = preferences.getItem(key);
      const v = Number(raw);
      if (raw !== null && v >= (book ? 560 : 0) && Number.isFinite(v)) return v;
    } catch {}
    return base;
  });
  const box = useRef(null);
  const [width, measure] = useState(base);
  useLayoutEffect(() => {
    const el = box.current;
    const observer = new ResizeObserver(() => measure(el.offsetWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const drag = useRef(null);
  function save(v) {
    set(v);
    try {
      preferences.setItem(key, String(v));
    } catch {}
  }
  function limit(v) {
    if (book) {
      const rail = parseFloat(
        getComputedStyle(box.current).getPropertyValue("--rail"),
      );
      const max = window.innerWidth - rail - 160;
      return Math.round(Math.min(max, Math.max(Math.min(max, 560), v)));
    }
    const style = getComputedStyle(box.current);
    const available =
      window.innerWidth -
      parseFloat(style.getPropertyValue("--rail")) -
      parseFloat(style.getPropertyValue("--detail-gap"));
    return Math.max(0, Math.round(available - Math.max(560, v)));
  }
  function start(e) {
    if (e.button !== 0 || drag.current) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      width: el.parentElement.getBoundingClientRect().width,
    };
  }
  function move(e) {
    const d = drag.current;
    if (d?.id === e.pointerId) set(limit(d.width + d.x - e.clientX));
  }
  function end(e) {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    if (e.type === "pointerup" && Math.abs(e.clientX - d.x) > 1)
      save(limit(d.width + d.x - e.clientX));
  }
  function keys(e) {
    const v = e.currentTarget.parentElement.getBoundingClientRect().width;
    if (e.key === "Home" || e.key === "Enter") save(base);
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight")
      save(limit(v + (e.key === "ArrowLeft" ? 24 : -24)));
    else return;
    e.preventDefault();
  }
  return (
    <>
      {!book && (
        <div
          className="detail-backdrop"
          aria-hidden="true"
          onClick={onBackdrop}
          style={{ pointerEvents: onBackdrop ? "auto" : "none" }}
        />
      )}
      <aside
        {...props}
        ref={box}
        className={"detail-drawer " + className}
        style={
          book
            ? { "--preferred-width": size ? size + "px" : undefined }
            : { "--extra-inset": size + "px" }
        }
      >
        <div
          className="drawer-grip"
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label="Điều chỉnh chiều rộng bảng"
          aria-valuenow={width}
          aria-valuemin={Math.min(width, 560)}
          aria-valuemax={Math.max(width, window.innerWidth)}
          title="Kéo để đổi chiều rộng · Nhấp đúp để đặt lại"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onLostPointerCapture={end}
          onDoubleClick={() => save(base)}
          onKeyDown={keys}
        />
        {children}
      </aside>
    </>
  );
}
