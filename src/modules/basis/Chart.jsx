import { useChartData } from "./useChartData.js";
import { gesture, viewport, labels, placeLabels } from "./basis-view.js";
import React, { useEffect, useState, useRef } from "react";
import { clock, date, fmt, price, M } from "./display.js";

import { markerLayer } from "../alerts/markers.js";
import { allLabels, connector } from "./basis-view.js";

function SignalLines({ rows, groups, hit, w, live }) {
  const ref = useRef();
  React.useLayoutEffect(() => {
    const dx = (w - 127) / Math.max(1, rows.length - 1);
    const scale = {
      width: () => w - 5,
      height: () => 37,
      logicalToCoordinate: (j) => 87 + (live ? j : rows.length - 1) * dx,
    };
    const layer = markerLayer(
      ref.current,
      scale,
      M,
      hit,
      (t) => date(t * 1000),
      2,
    );
    layer.set(groups);
    // Rows are keyed by close time. On a live chart the alert starts at the next open.
    layer.draw(rows.map((r) => ({ time: (r.t - M) / 1000 })));
    return () => layer.set([]);
  }, [groups, hit, w, live, rows[0].t, rows.at(-1).t, rows.length]);
  return <div className="signal-layer" ref={ref} aria-hidden="true" />;
}
function Chart({ hit, view, setView, live, linked = false, groups }) {
  const { data, err } = useChartData(hit, live, linked);
  const [cursor, point] = useState(null);
  const pan = useRef();
  const last = data.at(-1),
    total = data.length;
  const { count, offset } = viewport(total, view);
  const start = total - offset - count;
  const rows = data.slice(start, start + count);
  const [{ width, height }, resize] = useState({ width: 940, height: 400 });
  const h = Math.max(200, height);
  const w = Math.max(300, width, linked ? 127 + count * 11 : 0);
  React.useLayoutEffect(() => {
    if (linked && pan.current) pan.current.scrollLeft = pan.current.scrollWidth;
  }, [linked, count, width]);
  const fingers = useRef(new Map()),
    drag = useRef(null);
  useEffect(() => {
    const node = pan.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) =>
      resize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(node);
    function deactivate(e) {
      if (!node.contains(e.target) && document.activeElement === node)
        node.blur();
    }
    document.addEventListener("pointerdown", deactivate, true);
    function wheel(e) {
      if (document.activeElement !== node || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (!e.deltaY) return;
      const rect = node.querySelector("svg").getBoundingClientRect();
      const at = fraction(e.clientX, rect);
      const ratio = Math.exp(
        Math.sign(e.deltaY) *
          Math.min(0.55, Math.max(0.17, Math.abs(e.deltaY) * 0.0025)),
      );
      setView((old) => gesture(total, old, ratio, at));
      point(at);
    }
    node.addEventListener("wheel", wheel, { passive: false });
    return () => {
      observer.disconnect();
      document.removeEventListener("pointerdown", deactivate, true);
      node.removeEventListener("wheel", wheel);
    };
  }, [total, w]);
  function fraction(clientX, box) {
    return Math.min(
      1,
      Math.max(0, (((clientX - box.left) * w) / box.width - 87) / (w - 127)),
    );
  }
  function positions() {
    const [a, b] = fingers.current.values();
    return {
      mid: b == null ? a : (a + b) / 2,
      distance: b == null ? 1 : Math.max(1, Math.abs(a - b)),
    };
  }
  function down(e) {
    if (e.button !== 0 || fingers.current.size >= 2) return;
    pan.current.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, e.clientX);
    drag.current = { ...positions(), view };
    point(fraction(drag.current.mid, e.currentTarget.getBoundingClientRect()));
  }
  function up(e) {
    if (!fingers.current.delete(e.pointerId)) return;
    drag.current = fingers.current.size ? { ...positions(), view } : null;
  }
  function follow(e) {
    const box = e.currentTarget.getBoundingClientRect();
    if (!fingers.current.has(e.pointerId)) {
      point(fraction(e.clientX, box));
      return;
    }
    fingers.current.set(e.pointerId, e.clientX);
    const { mid, distance } = positions(),
      base = drag.current;
    const to = fraction(mid, box);
    setView(
      gesture(
        total,
        base.view,
        base.distance / distance,
        fraction(base.mid, box),
        to,
      ),
    );
    point(to);
  }
  const visible = labels(rows, w - 127, hit.t);
  if (!last)
    return <p className="basis-caption">{err || "Đang tải biểu đồ…"}</p>;
  const prices = rows.flatMap((x) => [x.i, x.f]),
    min = Math.min(...prices),
    max = Math.max(...prices),
    span = Math.max(max - min, max * 0.00001);
  const X = (j) => 87 + (j * (w - 127)) / Math.max(1, rows.length - 1),
    Y = (p) =>
      linked
        ? h - 106 - ((h - 192) * (p - min)) / span
        : h - 65 - ((h - 124) * (p - min)) / span;
  const delta = (j) => {
    const a = rows[j],
      b = data[start + j - 1];
    return b && a.t - b.t === M ? a.b - b.b : null;
  };
  const j = Math.round((cursor ?? 1) * (count - 1)),
    a = rows[j];
  const pump = !linked && hit.kind === "pump",
    r = hit.rule || {};
  const points = rows.map((x, k) => {
    const running = live && x === last,
      d = delta(k),
      p = rows[k - 1]?.b ?? x.b - d;
    const positive = pump
      ? r.up && d !== null && p > 0 && x.b > 0 && d >= r.positive - 1e-10
      : x.t === hit.t;
    const negative = pump
      ? r.down && d !== null && p < 0 && x.b < 0 && d <= -r.negative + 1e-10
      : x.b <= r.trigger;
    const bridge = linked
      ? connector(
          hit,
          x,
          running,
          groups.some(
            (g) =>
              g.t === x.t && g.labels.some(([name]) => name === "Basis 15m"),
          ),
        )
      : null;
    const color = linked
      ? bridge || "var(--subtle)"
      : running
        ? "#ffcb62"
        : positive
          ? "#54dfb6"
          : negative
            ? "#ff7a88"
            : "var(--subtle)";
    const f = Y(x.f),
      i = Y(x.i);

    return {
      bridge,
      running,
      positive,
      negative,
      color,
      f,
      i,
      x: X(k),
      top: Math.min(f, i),
      bottom: Math.max(f, i),
      required: positive || negative || x.t === hit.t,
    };
  });
  const slots = linked ? allLabels(points, h) : placeLabels(points, visible, h);
  return (
    <>
      <div className="basis-key">
        <span style={{ color: "#48bffa" }}>━ Futures</span>
        <span>━ Index</span>
        {!linked && (
          <>
            <span className="green">● {pump ? "Pump dương" : "Hồi phục"}</span>
            <span className="red">
              ● {pump ? "Pump âm" : "Basis ≤ " + r.trigger + "%"}
            </span>
            {!pump && <span className="amber">◆ Đáy Close</span>}
            {live && <span className="amber">◌ Đang chạy</span>}
          </>
        )}
      </div>
      {err && <div className="warn">{err} · Đang thử lại</div>}
      <div
        className={linked ? "basis-scroll linked-scroll" : "basis-scroll"}
        ref={pan}
        tabIndex={0}
        aria-label="Nhấp để bật thu phóng biểu đồ"
      >
        <div
          style={{
            position: "relative",
            width: linked ? w : "100%",
            height: "100%",
          }}
        >
          {linked && (
            <SignalLines
              rows={rows}
              hit={hit}
              groups={groups}
              w={w}
              live={live}
            />
          )}
          <svg
            role="img"
            aria-label="Giá Futures và Index theo giờ Việt Nam"
            viewBox={"0 0 " + w + " " + h}
            data-count={count}
            data-offset={offset}
            onDoubleClick={() => {
              point(null);
              setView({ count: linked ? 50 : 30, offset: 0 });
            }}
            onPointerUp={up}
            onLostPointerCapture={up}
            onPointerCancel={up}
            onPointerMove={follow}
            onPointerDown={down}
            onPointerLeave={() => point(null)}
          >
            {Array.from({ length: 6 }, (_, k) => {
              const p = min + (k * span) / 5;
              return (
                <g key={k}>
                  <line
                    x1={80}
                    x2={w - 12}
                    y1={Y(p)}
                    y2={Y(p)}
                    stroke="var(--grid)"
                  />
                  <text x={73} y={Y(p) + 4} textAnchor="end">
                    {price(p)}
                  </text>
                </g>
              );
            })}
            <text x="14" y="25">
              USDT
            </text>
            {rows.map((x, k) =>
              !linked && x.t === hit.t ? (
                <g key={k}>
                  <rect
                    x={X(k) - 26}
                    y="34"
                    width="52"
                    height={h - 78}
                    fill="var(--accent)"
                    fillOpacity=".13"
                  />
                  <text
                    x={X(k)}
                    y="22"
                    fill="var(--accent)"
                    textAnchor="middle"
                  >
                    Tín hiệu
                  </text>
                </g>
              ) : null,
            )}
            {(!linked || cursor !== null) && (
              <line
                x1={X(j)}
                x2={X(j)}
                y1="36"
                y2={h - 45}
                stroke="var(--edge)"
                strokeDasharray="3 4"
              />
            )}
            {["i", "f"].map((field) => (
              <path
                key={field}
                fill="none"
                stroke={field === "i" ? "var(--text)" : "#48bffa"}
                strokeWidth={field === "i" ? 3 : 2}
                d={rows
                  .map(
                    (x, k) =>
                      (k && x.t - rows[k - 1].t === M ? "L" : "M") +
                      X(k) +
                      " " +
                      Y(x[field]),
                  )
                  .join(" ")}
              />
            ))}
            {rows.map((x, k) => {
              const { running, positive, negative, color, f, i } = points[k];
              return (
                <g
                  key={x.t}
                  transform={"translate(" + X(k) + ",0)"}
                  textAnchor="middle"
                >
                  {linked && points[k].bridge && (
                    <line
                      className="basis-bridge"
                      y1={i}
                      y2={f}
                      stroke={points[k].bridge}
                      strokeWidth={1.5}
                      strokeOpacity={0.4}
                      strokeLinecap="round"
                      strokeDasharray="0.1 4"
                    />
                  )}
                  {!linked && (positive || negative || running) && (
                    <line
                      y1={i}
                      y2={f}
                      stroke={color}
                      strokeDasharray="3 3"
                      strokeWidth="2"
                    />
                  )}
                  <circle cy={i} r="3.4" fill="white" />
                  <circle cy={f} r="3" fill="#48bffa" />
                  {!linked && running && (
                    <circle
                      cy={f}
                      r="7"
                      fill="none"
                      stroke={color}
                      strokeWidth="2"
                    />
                  )}
                  {!linked && hit.lowTime === x.t && (
                    <text y={f + 18} fill="#ffcb62">
                      ◆
                    </text>
                  )}
                  {visible.has(k) && (
                    <text y={h - 18} fill={running ? color : "var(--muted)"}>
                      {clock(x.t - M)}
                    </text>
                  )}
                </g>
              );
            })}
            {Array.from(slots, ([k, y]) => (
              <text
                key={k}
                x={X(k)}
                y={y}
                fill={points[k].color}
                className="basis-label"
                data-required={points[k].required}
                textAnchor="middle"
                pointerEvents="none"
              >
                {fmt(rows[k].b)}
              </text>
            ))}
          </svg>
        </div>
      </div>
      <div className="basis-info">
        <b>
          {date(a.t - M)} – {clock(linked && !live && a === last ? hit.t : a.t)}{" "}
          VN
        </b>
        <span>
          {live && a === last
            ? err
              ? "Dữ liệu cũ"
              : "Đang chạy"
            : linked && !live && a === last && hit.t % M
              ? "Tại tín hiệu"
              : "Đã đóng"}
        </span>
        <span style={{ color: "#48bffa" }}>Futures {price(a.f)}</span>
        <span>Index {price(a.i)}</span>
        <span>Basis {fmt(a.b)}</span>
        <span>Δ {delta(j) === null ? "—" : fmt(delta(j), " pp")}</span>
      </div>
      <p className="basis-caption">
        Giờ mở nến (VN) · {count}/{Math.min(total, 100)} nến ·{" "}
        {live
          ? "Trực tiếp · REST dự phòng mỗi 2 giây"
          : "Kết thúc tại nến cảnh báo"}{" "}
        · Nhấp vào biểu đồ rồi cuộn để thu phóng · Kéo để di chuyển · Nhấp đúp
        để về {linked ? 50 : 30} nến.
      </p>
    </>
  );
}

export { Chart };
