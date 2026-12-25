// UTC+7 wall-clock fields for display and datetime-local inputs.
export const vietnamIso = (timestamp) =>
  new Date(timestamp + 7 * 3600000).toISOString();
export const compactAmount = new Intl.NumberFormat("en-US", {
  notation: "compact",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
