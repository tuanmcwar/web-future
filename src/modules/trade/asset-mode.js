// Account totals in Multi-Assets are USD. Trade tickets and limits remain in USDT.
function amount(value) {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim()))
    return null;
  return Number.isFinite(+value) ? +value : null;
}

export async function accountSummary(account, multi, call) {
  const wallet = account.assets.find((x) => x.asset === "USDT");
  if (!multi && !wallet) throw Error("Không tìm thấy số dư USDT.");
  const summary = {
    multi,
    unit: multi ? "USD" : "USDT",
    balance: amount(multi ? account.totalWalletBalance : wallet.walletBalance),
    margin: amount(multi ? account.totalInitialMargin : wallet.initialMargin),
    pnl: amount(
      multi ? account.totalUnrealizedProfit : wallet.unrealizedProfit,
    ),
    available: amount(
      multi ? account.availableBalance : wallet.availableBalance,
    ),
    availableUSDT: amount(wallet?.availableBalance),
  };
  if (multi) {
    // Prefer Binance's collateral-adjusted total. Never add individual wallets.
    try {
      const data = await call(
        "v1/assetIndex",
        { symbol: "USDTUSD" },
        "GET",
        false,
      );
      const rate = amount(
        [].concat(data).find((x) => x?.symbol === "USDTUSD")?.index,
      );
      if (rate > 0 && summary.available !== null) {
        summary.availableUSDT = summary.available / rate;
        summary.estimated = true;
      }
    } catch {
      // Some Demo accounts do not expose the asset index. Retain the USDT limit.
    }
    if (!(summary.available > 0))
      summary.availableUSDT = summary.available === null ? null : 0;
  }
  return summary;
}
