// The two-vote majority takes precedence over a lone opposing position.
export function pumpScore(values) {
  if (!Array.isArray(values)) return null;
  const counts = ["long", "short"].map((side) => ({
    side,
    count: values.slice(0, 3).filter((pair) => pair?.[side] > 60).length,
  }));
  return (
    counts.find((x) => x.count >= 2) ??
    counts.find((x) => x.count === 1 && values[2]?.[x.side] > 60) ??
    null
  );
}
