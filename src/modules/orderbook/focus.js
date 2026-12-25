// Coordinates are relative to the React Flow canvas, which starts after the rail.
export function focusViewport({ x, y, width, height }, space, screenHeight) {
  const zoom = Math.max(
    0.12,
    Math.min(1, (space - 16) / width, (screenHeight - 160) / height),
  );
  return {
    x: space / 2 - (x + width / 2) * zoom,
    y: screenHeight / 2 - (y + height / 2) * zoom,
    zoom,
  };
}

export function matchingSymbols(nodes, query) {
  const term = query.trim().toUpperCase().replace(/\.P$/, "");
  return nodes.map((n) => n.id).filter((s) => s.includes(term));
}
