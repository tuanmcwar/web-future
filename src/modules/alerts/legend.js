import { closeChange } from "./chart-values.js";
import { signed } from "./format.js";
const fields = ["open", "high", "low", "close"];
export function precision(bars) {
  return Math.min(
    12,
    Math.max(
      2,
      ...bars.flatMap((b) =>
        fields.map((k) => {
          const [m, e] = String(b[k]).split("e");
          return (m.split(".")[1]?.length || 0) - Number(e || 0);
        }),
      ),
    ),
  );
}

export function paintLegend(info, bars, hover, digits) {
  let i = hover == null ? -1 : bars.findIndex((b) => b.time === hover);
  if (i < 0) i = bars.length - 1;
  const b = bars[i],
    change = closeChange(b, bars[i - 1]);
  info.textContent =
    fields
      .map((k) => k[0].toUpperCase() + " " + b[k].toFixed(digits))
      .join("   ") +
    " (" +
    signed(change) +
    ")";
  info.style.color = b.close >= b.open ? "#35d4a7" : "#fb647c";
}
