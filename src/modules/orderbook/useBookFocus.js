import { useLayoutEffect } from "react";
import { focusViewport } from "./focus.js";

// Only the viewport changes. Never send a move action for automatic centering.
export function useBookFocus(canvas, flow, coin, mobile) {
  const id = coin?.id,
    x = coin?.position.x,
    y = coin?.position.y;
  useLayoutEffect(() => {
    if (!id || mobile) return;
    const board = canvas.current;
    const detail = board.parentElement.querySelector(".book-detail");
    const card = Array.from(board.querySelectorAll(".react-flow__node")).find(
      (el) => el.dataset.id === id,
    );
    if (!detail || !card) return;
    function center() {
      if (!flow.current || !card.isConnected || !detail.isConnected) return;
      const space = board.clientWidth - detail.offsetWidth;
      const width = card.offsetWidth,
        height = card.offsetHeight;
      if (space <= 0 || !width || !height) return;
      flow.current.setViewport(
        focusViewport({ x, y, width, height }, space, board.clientHeight),
      );
    }
    center();
    const observer = new ResizeObserver(center);
    for (const el of [board, detail, card]) observer.observe(el);
    return () => observer.disconnect();
  }, [canvas, flow, id, x, y, mobile]);
}
