import { duration, measureValues } from "./chart-values.js";
import { signed, volume } from "./format.js";

const clamp = (x, max) => Math.max(0, Math.min(x, max));
export function attachRuler({
  plot,
  chart,
  series,
  rows,
  digits,
  onMode,
  activate,
  button,
}) {
  const scale = chart.timeScale(),
    region = plot.querySelector(".ruler-region"),
    card = plot.querySelector(".ruler-card"),
    label = card.querySelector("output");
  const events = new AbortController(),
    opts = { capture: true, signal: events.signal };
  let a,
    b,
    armed = false,
    drag = null;
  function draw() {
    region.hidden = card.hidden = true;
    if (!a) return;
    const data = measureValues(rows(), a, b || a);
    if (!data) {
      clear();
      return;
    }
    const x1 = scale.logicalToCoordinate(data.start),
      x2 = scale.logicalToCoordinate(data.end);
    const y1 = series.priceToCoordinate(a.price),
      y2 = series.priceToCoordinate((b || a).price);
    if ([x1, x2, y1, y2].some((v) => v == null)) return;
    const w = scale.width(),
      h = plot.clientHeight - scale.height();
    if (
      Math.max(x1, x2) < 0 ||
      Math.min(x1, x2) > w ||
      Math.max(y1, y2) < 0 ||
      Math.min(y1, y2) > h
    )
      return;
    let left = clamp(Math.min(x1, x2), w),
      right = clamp(Math.max(x1, x2), w),
      top = clamp(Math.min(y1, y2), h),
      bottom = clamp(Math.max(y1, y2), h);
    plot.classList.toggle("falling", data.delta < 0);
    region.hidden = false;
    Object.assign(region.style, {
      left: left + "px",
      top: top + "px",
      width: Math.max(2, right - left) + "px",
      height: Math.max(2, bottom - top) + "px",
    });
    if (!b) return;
    const d = digits();
    const delta = (data.delta > 0 ? "+" : "") + data.delta.toFixed(d);
    label.textContent =
      signed(data.percent) +
      "  ·  " +
      delta +
      "\n" +
      a.price.toFixed(d) +
      " → " +
      b.price.toFixed(d) +
      "\n" +
      data.count +
      " nến · " +
      duration(data.seconds) +
      "\nVol " +
      (data.volume == null ? "—" : volume.format(data.volume) + " USDT");
    card.hidden = false;
    const cw = card.offsetWidth,
      ch = card.offsetHeight;
    let x = (left + right - cw) / 2,
      y = top - ch - 9;
    if (y < 0) {
      y = bottom + 9;
      if (y + ch > h) {
        x = right + cw + 8 < w ? right + 8 : left - cw - 8;
        y = (top + bottom - ch) / 2;
      }
    }
    card.style.left = clamp(x, w - cw) + "px";
    card.style.top = clamp(y, h - ch) + "px";
  }
  function setMode(v) {
    armed = v;
    plot.classList.toggle("measuring", v);
    onMode(v);
  }
  function clear() {
    a = b = drag = null;
    setMode(false);
    region.hidden = card.hidden = true;
  }
  function point(e) {
    const r = plot.getBoundingClientRect(),
      list = rows();
    const idx = scale.coordinateToLogical(e.clientX - r.left);
    const price = series.coordinateToPrice(
      clamp(e.clientY - r.top, r.height - scale.height()),
    );
    if (idx == null || !(price > 0) || !list.length) return null;
    return { time: list[clamp(Math.round(idx), list.length - 1)].time, price };
  }
  function down(e) {
    if (
      !e.isPrimary ||
      e.button !== 0 ||
      card.contains(e.target) ||
      (!armed && !e.shiftKey)
    )
      return;
    const p = point(e);
    if (!p) return;
    e.preventDefault();
    e.stopPropagation();
    activate(true);
    setMode(true);
    const second = !!a && !b;
    if (second) b = p;
    else {
      a = p;
      b = null;
    }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, second };
    plot.setPointerCapture(e.pointerId);
    draw();
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    e.preventDefault();
    e.stopPropagation();
    if (!drag.second && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 3)
      return;
    b = point(e) || b;
    draw();
  }
  function end(e) {
    if (!drag || drag.id !== e.pointerId) return;
    move(e);
    drag = null;
    if (b) setMode(false);
  }
  button.addEventListener(
    "click",
    () => {
      const next = !armed;
      clear();
      activate(true);
      setMode(next);
    },
    opts,
  );
  card.querySelector("button").addEventListener("click", clear, opts);
  plot.addEventListener("pointerdown", down, opts);
  plot.addEventListener("pointermove", move, opts);
  plot.addEventListener("pointerup", end, opts);
  plot.addEventListener("pointercancel", clear, opts);
  plot.addEventListener(
    "touchstart",
    (e) => {
      if (armed && !card.contains(e.target)) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    { ...opts, passive: false },
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && (armed || a)) {
        e.preventDefault();
        e.stopPropagation();
        clear();
      }
    },
    opts,
  );
  return {
    draw,
    clear,
    dispose() {
      events.abort();
      region.hidden = card.hidden = true;
    },
  };
}
