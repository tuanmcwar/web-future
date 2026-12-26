export function isReversal(current, saved) {
  return (
    Number.isFinite(current) &&
    Number.isFinite(saved) &&
    ((current > 0 && saved < 0) || (current < 0 && saved > 0))
  );
}
