import { syncClock, DemoError } from "./demo-clock.js";
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  randomUUID,
} from "node:crypto";
import { schema } from "../../database/schema.js";

// This module deliberately has no order, transfer, or production endpoint.
export async function inspectDemo({ key, secret }, full = false, send = fetch) {
  async function read(path, retried = false) {
    const offset = await syncClock(send, retried);
    const q = "timestamp=" + (Date.now() + offset) + "&recvWindow=5000";
    const signature = createHmac("sha256", secret).update(q).digest("hex");
    const r = await send(
      "https://demo-fapi.binance.com/fapi/" +
        path +
        "?" +
        q +
        "&signature=" +
        signature,
      {
        method: "GET",
        headers: { "X-MBX-APIKEY": key },
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      },
    );
    const data = await r.json().catch(() => null);
    if (data?.code === -1021 && !retried) return read(path, true);
    if (!r.ok || data?.code < 0) {
      const code = Number.isSafeInteger(data?.code) ? data.code : r.status;
      const reason =
        {
          "-1021": "Đồng hồ lệch sau khi đồng bộ.",
          "-1022": "Chữ ký không hợp lệ. Kiểm tra Secret.",
          "-2014": "Sai định dạng API Key.",
          "-2015": "Kiểm tra khóa Demo, IP và quyền đọc.",
        }[code] || "Không xác minh được kết nối.";
      throw new DemoError("Binance Demo " + code + " · " + reason);
    }
    return data;
  }
  const data = await read("v3/account");
  if (!Array.isArray(data.positions) || !Array.isArray(data.assets))
    throw Error("demo");
  if (!full) return;
  const [normal, algo] = await Promise.all([
    read("v1/openOrders"),
    read("v1/openAlgoOrders"),
  ]);
  if (
    !Array.isArray(normal) ||
    !Array.isArray(algo) ||
    data.positions.some(
      (p) => p.positionAmt == null || !Number.isFinite(+p.positionAmt),
    )
  )
    throw Error("demo");
  return {
    positions: data.positions.filter((p) => +p.positionAmt !== 0).length,
    orders: normal.length + algo.length,
  };
}

export function seal(pair, master, aad) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", master, iv);
  c.setAAD(aad);
  const body = Buffer.concat([
    c.update(JSON.stringify(pair), "utf8"),
    c.final(),
  ]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
export function unseal(text, master, aad) {
  const raw = Buffer.from(text, "base64");
  const c = createDecipheriv("aes-256-gcm", master, raw.subarray(0, 12));
  c.setAAD(aad);
  c.setAuthTag(raw.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([c.update(raw.subarray(28)), c.final()]).toString("utf8"),
  );
}
export function demoKeys(
  { db, userId },
  env = process.env,
  probe = inspectDemo,
) {
  db.exec(schema.trading);
  const raw = env.TRADING_MASTER_KEY?.trim() || "";
  const master = /^[a-f0-9]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : null;
  const aad = Buffer.from("Future:demo:" + userId);
  const read = () =>
    db
      .prepare("SELECT sealed,revision FROM trading_demo_keys WHERE user_id=?")
      .get(userId);
  function status() {
    const current = read();
    return {
      configured: !!current,
      ready: !!master,
      revision: current?.revision || "",
    };
  }
  let busy = false;
  async function handle(input, valid) {
    if (input.op === "tradeStatus") return status();
    if (!master)
      throw Error("Cần đặt TRADING_MASTER_KEY gồm 64 ký tự hex trên máy chủ.");
    if (busy) throw Error("Đang kiểm tra tài khoản. Thử lại sau.");
    busy = true;
    try {
      const previous = read();
      if (input.revision !== (previous?.revision || ""))
        throw Error("Cấu hình đã thay đổi. Mở lại tab Trading.");
      let old;
      if (previous) {
        try {
          old = unseal(previous.sealed, master, aad);
        } catch {
          throw Error(
            "Không giải mã được tài khoản cũ. Kiểm tra TRADING_MASTER_KEY.",
          );
        }
      }
      const remove = input.op === "tradeRemove";
      const checking = input.op === "tradeCheck";
      if (!checking && !remove && input.op !== "tradeSave")
        throw Error("Thao tác không hợp lệ.");
      if (!remove) {
        const pair =
          checking && !input.key && !input.secret
            ? old
            : { key: input.key, secret: input.secret };
        if (
          !pair ||
          ![pair.key, pair.secret].every(
            (s) => typeof s === "string" && /^[A-Za-z0-9_-]{16,256}$/.test(s),
          )
        )
          throw Error("Cần đủ API Key và Secret HMAC của Binance Demo.");
        try {
          await probe(pair);
        } catch (e) {
          if (e instanceof DemoError) throw e;
          throw Error(
            "Không xác minh được API Demo. Kiểm tra khóa, quyền đọc, IP và kết nối.",
          );
        }
        if (!valid()) throw Error("Phiên đã hết hạn.");
        if (checking) return { ...status(), checked: true };
      }
      if (old) {
        let warning;
        try {
          const { positions, orders } = await probe(old, true);
          if (positions || orders)
            warning =
              "Tài khoản cũ còn " +
              positions +
              " vị thế và " +
              orders +
              " lệnh chờ.";
        } catch {
          warning = "Không kiểm tra được vị thế và lệnh chờ trên tài khoản cũ.";
        }
        if (!valid()) throw Error("Phiên đã hết hạn.");
        if (warning && input.ack !== warning) return { ...status(), warning };
      }
      if (!valid()) throw Error("Phiên đã hết hạn.");
      if (remove)
        db.prepare("DELETE FROM trading_demo_keys WHERE user_id=?").run(userId);
      else
        db.prepare(
          "INSERT INTO trading_demo_keys VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET sealed=excluded.sealed,revision=excluded.revision",
        ).run(
          userId,
          seal({ key: input.key, secret: input.secret }, master, aad),
          randomUUID(),
        );
      return status();
    } finally {
      busy = false;
    }
  }
  return { handle, status };
}
