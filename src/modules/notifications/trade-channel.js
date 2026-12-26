import { seal, unseal } from "../trade/demo-keys.js";

// Separate record, so replacing public alert settings cannot expose or reset the trading bot.
export function tradeChannel(db, env) {
  const raw = env.TRADING_MASTER_KEY?.trim() || "";
  const key = /^[a-f0-9]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : null;
  const aad = Buffer.from("Future:telegram:trading");
  const read = () =>
    db.prepare("SELECT body FROM notify_config WHERE id=2").get()?.body;
  let stored = read(),
    pair;
  if (stored && key) {
    try {
      pair = unseal(stored, key, aad);
    } catch {}
  }
  const view = () => ({
    ready: !!key,
    configured: !!stored,
    locked: !!stored && !pair,
    channel: pair?.channel || "",
  });
  function save(input) {
    if (!key) throw Error("Cần TRADING_MASTER_KEY để lưu bot riêng.");
    if (stored && !pair)
      throw Error("Kiểm tra TRADING_MASTER_KEY trước khi đổi bot.");
    const token = input.token?.trim() || pair?.token || "",
      channel = input.channel?.trim() || "";
    if (
      !/^\d+:[a-zA-Z0-9_-]{20,120}$/.test(token) ||
      !/^(-?\d{1,20}|@[a-zA-Z0-9_]{4,32})$/.test(channel)
    )
      throw Error("Kiểm tra Bot Token và Chat ID Trading.");
    if (
      (channel !== pair?.channel || token !== pair?.token) &&
      db
        .prepare(
          "SELECT 1 FROM notify_queue WHERE kind='trade' AND tg!=0 LIMIT 1",
        )
        .get() &&
      !input.redirect
    )
      throw Error(
        "Còn tin Trading chờ gửi. Xác nhận chuyển các tin này trước khi lưu.",
      );
    const encrypted = seal({ token, channel }, key, aad);
    db.prepare("INSERT OR REPLACE INTO notify_config VALUES(2,?)").run(
      encrypted,
    );
    db.exec(
      "UPDATE notify_queue SET tg=1,tries=0,due=0 WHERE kind='trade' AND tg=-1",
    );
    stored = encrypted;
    pair = { token, channel };
    return view();
  }
  return {
    view,
    save,
    destination: (shared) => (stored ? pair : shared.enabled ? shared : null),
  };
}
