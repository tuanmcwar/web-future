import React, { useLayoutEffect, useEffect } from "react";
import {
  useStore,
  useViewport,
  useReactFlow,
  ViewportPortal,
} from "@xyflow/react";
import { groupOf } from "./layout.js";
import "./links.css";

export function Links({ nodes, focused, menu }) {
  const width = useStore((s) => s.width),
    height = useStore((s) => s.height);
  const { x, y, zoom } = useViewport(),
    { setViewport } = useReactFlow();
  const ids = nodes.map((n) => n.id + ":" + n.data.zone).join(",");
  const board = nodes[0]?.data.boardWidth || 1920;
  useLayoutEffect(() => {
    if (!width || !height || focused) return;
    const z = Math.min(width / board, height / 1250);
    setViewport({ x: width / 2, y: height / 2, zoom: z });
  }, [width, height, ids, board, setViewport]);
  if (focused || !nodes.length) return null;
  return (
    <>
      <ViewportPortal>
        <svg
          width="1"
          height="1"
          style={{
            overflow: "visible",
            pointerEvents: "none",
            position: "absolute",
          }}
        >
          {["BASIS", "PUMP"].map((group) => {
            const left = group === "BASIS",
              x0 = ((left ? 24 : width - 24) - x) / zoom,
              y0 = (height / 2 - y) / zoom;
            return nodes
              .filter((n) => n.data.tags?.some((t) => groupOf(t) === group))
              .map((n) => {
                const x1 = n.position.x + (left ? 0 : 344),
                  y1 = n.position.y + (n.measured?.height || 330) / 2;
                // Separate curves for cards in the same row, even when the nearer card covers the middle of a line.
                const bend =
                  Math.sign(y1 - y0 || 1) *
                  Math.min(68, Math.abs(x1 - x0) * 0.11);
                const d = `M ${x0} ${y0} C ${x0 + (x1 - x0) * 0.34} ${y0 + bend}, ${x1 - (x1 - x0) * 0.29} ${y1}, ${x1} ${y1}`;
                return (
                  <g key={group + n.id} fill="none">
                    <path
                      d={d}
                      vectorEffect="non-scaling-stroke"
                      stroke="white"
                      opacity=".79"
                      strokeWidth="1.15"
                      strokeDasharray="5 6"
                    />
                    <path
                      d={d}
                      vectorEffect="non-scaling-stroke"
                      stroke="transparent"
                      strokeWidth="14"
                      pointerEvents="stroke"
                      style={{ cursor: "context-menu" }}
                      onContextMenu={(e) => menu(e, n, group)}
                    />
                  </g>
                );
              });
          })}
        </svg>
      </ViewportPortal>
      <div className="book-hub basis-hub">BASIS</div>
      <div className="book-hub pump-hub">PUMP</div>
    </>
  );
}
export function BookMenu({ value, close, act, remove }) {
  useEffect(() => {
    if (!value) return;
    function dismiss(e) {
      if (e.key === "Escape" || (!e.key && !e.target.closest?.(".book-menu")))
        close();
    }
    window.addEventListener("pointerdown", dismiss, true);
    window.addEventListener("keydown", dismiss);
    return () => {
      window.removeEventListener("pointerdown", dismiss, true);
      window.removeEventListener("keydown", dismiss);
    };
  }, [value]);
  if (!value) return null;
  const { n, group, x, y } = value;
  function run(op, g) {
    close();
    act(op, n.id, { group: g });
  }
  return (
    <div
      className="book-menu"
      role="menu"
      style={{
        left: Math.max(0, Math.min(x, innerWidth - 214)),
        top: Math.max(0, Math.min(y, innerHeight - 244)),
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <strong>
        {n.id}
        {group && " · " + group}
      </strong>
      {group ? (
        <button className="red" onClick={() => run("unlink", group)}>
          Xóa dây nối
        </button>
      ) : (
        <>
          {["BASIS", "PUMP"].map((g) => {
            const added = n.data.tags.some((t) => groupOf(t) === g);
            return (
              <button key={g} disabled={added} onClick={() => run("link", g)}>
                {added ? "✓ Đã thêm vào" : "＋ Thêm vào"} {g}
              </button>
            );
          })}
          {n.data.pausedHit && (
            <button
              style={{ color: "#ffac54" }}
              onClick={() => {
                close();
                act("obPause", n.id, { paused: false });
              }}
            >
              Xóa tag ORDERBOOK
            </button>
          )}
          <button
            className="red"
            onClick={() => {
              close();
              remove(n.id);
            }}
          >
            Xóa coin
          </button>
        </>
      )}
    </div>
  );
}
