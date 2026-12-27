const pct = (x, sign = true) =>
  x == null ? "—" : (sign && x > 0 ? "+" : "") + x.toFixed(2) + "%";
function amount(x) {
  for (const [n, u] of [
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "K"],
    [1, ""],
  ])
    if (x >= n || n === 1) return (x / n).toFixed(2) + u + " USDT";
}
export function message({ s, kind, frame, t, body }) {
  const x = JSON.parse(body),
    iso = new Date(t + 25200000).toISOString();
  const time =
    "🕒 " +
    iso.slice(8, 10) +
    "/" +
    iso.slice(5, 7) +
    " · " +
    iso.slice(11, 16) +
    " VN";
  const bold = (v) => "<b>" + v + "</b>";
  if (kind === "ob")
    return {
      text: [
        bold(s + " | ORDER BOOK BASIS 15M"),
        time,
        "Imbalance " + bold(pct(x.before) + " → " + pct(x.imb)),
        "🟢 BUY " + bold(amount(x.buy)),
        "🔴 SELL " + bold(amount(x.sell)),
        "📊 " +
          (x.snapshot ? "Snapshot" : "Average") +
          " · Độ sâu ±" +
          x.depth +
          "%",
      ].join("\n\n"),
    };
  const up = x.change > 0;
  const title =
    kind === "price"
      ? (up ? "🚀 " : "🔻 ") +
        bold(s + " | PRICE " + (up ? "PUMP " : "DROP ") + frame.toUpperCase())
      : kind === "pump"
        ? (x.delta > 0 ? "🟢 " : "🔴 ") + bold(s + " | BASIS PUMP 15M")
        : kind === "recovery"
          ? "🟢 " + bold(s + " | BASIS RECOVERY 15M")
          : (kind === "buy" ? "🟢 " : "🔴 ") + bold(s + " | ORDER BOOK 15M");
  const lines = kind === "recovery" ? [title] : [title, time];
  if (kind === "price")
    lines.push(
      (up ? "📈" : "📉") + " Biến động giá " + bold(pct(x.change)),
      "💰 Volume " + bold(amount(x.vol)),
      "🟢 Buy " +
        bold(pct(x.buy, false)) +
        " / 🔴 Sell " +
        bold(pct(x.sell, false)),
      "📊 Delta/Vol " + bold(pct(x.dv)),
    );
  if (kind === "pump")
    lines.push(
      "Basis trước　" + bold(pct(x.before)),
      "Basis hiện tại　" + bold(pct(x.b)),
      (x.delta > 0 ? "🔺" : "🔻") +
        " Delta Basis " +
        bold((x.delta > 0 ? "+" : "") + x.delta.toFixed(2) + " pp"),
    );
  if (kind === "buy" || kind === "sell")
    lines.push(
      "🔄 " + bold("Đảo chiều " + kind.toUpperCase() + " đang nhiều"),
      "Imbalance " + bold(pct(x.before) + " → " + pct(x.imb)),
      "🟢 BUY　" + bold(amount(x.buy)),
      "🔴 SELL　" + bold(amount(x.sell)),
      "📊 " +
        (x.snapshot ? "Snapshot" : "Average") +
        " · Độ sâu ±5%" +
        (x.limited ? " · ⚠️ Thiếu phạm vi" : ""),
    );
  return {
    text: lines.join("\n\n"),
    reply_markup: {
      inline_keyboard: [
        [s, s + ".P"].map((text) => ({
          text: "Copy " + text,
          copy_text: { text },
        })),
      ],
    },
  };
}
