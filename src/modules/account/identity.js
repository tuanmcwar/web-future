import { timingSafeEqual } from "node:crypto";
import {
  derive,
  opts,
  random,
  digest,
  day,
  transaction,
  initIdentity,
  replacePassword,
} from "./passwords.js";
import { accountOptions } from "./options.js";
import { device } from "./access.js";

export function identity(store) {
  const { db, userId } = store;
  initIdentity(db);
  const options = accountOptions(db, userId);
  const sql = (q) => db.prepare(q);
  const account = () =>
    sql("SELECT * FROM users WHERE user_id=? AND role='admin'").get(userId);
  const find = sql(
    "SELECT * FROM sessions WHERE secret=? AND user_id=? AND expires>? AND local=?",
  );
  const attempts = new Map();
  let running = 0;
  async function verify(req, u, password, name) {
    const key = req.socket.remoteAddress,
      now = Date.now();
    let entry = attempts.get(key);
    if (!entry || now > entry.until) {
      entry = { until: now + 60000, n: 0 };
      attempts.set(key, entry);
    }
    if (entry.n >= 6 || running >= 2) throw Error("Thử lại sau một phút.");
    entry.n++;
    running++;
    try {
      const hash = await derive(
        typeof password === "string" && password.length <= 128 ? password : "",
        u.salt,
        32,
        opts,
      );
      if (
        !timingSafeEqual(hash, Buffer.from(u.hash, "hex")) ||
        u.username !== name ||
        account()?.hash !== u.hash
      )
        throw Error("Sai tên đăng nhập hoặc mật khẩu.");
      attempts.delete(key);
    } finally {
      running--;
    }
  }
  function lookup(req, ctx, touch = false) {
    const raw = (req.headers.cookie || "")
      .split(/;\s*/)
      .find((x) => x.startsWith(ctx.name + "="))
      ?.slice(ctx.name.length + 1);
    if (!raw || raw.length !== 64) return;
    const now = Date.now(),
      s = find.get(digest(raw), userId, now, +ctx.local);
    if (s && touch && now - s.last_seen > 30000)
      sql("UPDATE sessions SET last_seen=? WHERE id=?").run(now, s.id);
    return s;
  }
  function create(req, res, ctx, u, remember, automatic = false) {
    const raw = random(),
      now = Date.now(),
      seconds = (remember ? u.days * day : 12 * 3600000) / 1000;
    const prev = lookup(req, ctx);
    if (prev) sql("DELETE FROM sessions WHERE id=?").run(prev.id);
    const id = random();
    sql("INSERT INTO sessions VALUES(?,?,?,?,?,?,?,?)").run(
      id,
      userId,
      digest(raw),
      device(req.headers["user-agent"]),
      now,
      now + seconds * 1000,
      +automatic,
      +ctx.local,
    );
    res.setHeader(
      "Set-Cookie",
      ctx.name +
        "=" +
        raw +
        "; Path=/; HttpOnly; SameSite=Strict" +
        (ctx.local ? "" : "; Secure") +
        (remember ? "; Max-Age=" + seconds : ""),
    );
    return { id, automatic };
  }
  function info(u, s, ctx) {
    return {
      signedIn: true,
      options: options.read(),
      id: userId,
      username: u.username,
      display: u.display_name,
      role: u.role,
      days: u.days,
      requireLocal: !!u.require_local,
      initial: !!u.initial,
      local: ctx.local,
      automatic: !!s.automatic,
      sessions: sql(
        "SELECT id,device,last_seen,expires,automatic,local FROM sessions WHERE user_id=? AND expires>? ORDER BY last_seen DESC",
      )
        .all(userId, Date.now())
        .map((r) => ({ ...r, current: r.id === s.id })),
    };
  }
  async function handle(req, res, ctx, input) {
    const u = account(),
      op = input.op;
    if (!u) throw Error("Tài khoản chưa sẵn sàng");
    let s = lookup(req, ctx, true);
    if (op === "login") {
      await verify(req, u, input.password, input.username);
      s = create(req, res, ctx, u, input.remember === true);
    }
    if (
      !s &&
      op === "status" &&
      ctx.local &&
      !u.require_local &&
      !(req.headers.cookie || "")
        .split(/;\s*/)
        .some((x) => x.startsWith(ctx.name + "="))
    )
      s = create(req, res, ctx, u, false, true);
    if (!s) return { signedIn: false, days: u.days };
    const remove = sql("DELETE FROM sessions WHERE user_id=? AND id=?");
    if (op === "logout" || op === "logoutAll") {
      if (op === "logoutAll")
        sql("DELETE FROM sessions WHERE user_id=?").run(userId);
      else remove.run(userId, s.id);
      res.setHeader(
        "Set-Cookie",
        ctx.name +
          "=out; Path=/; HttpOnly; SameSite=Strict" +
          (ctx.local ? "" : "; Secure"),
      );
      return { signedIn: false, days: u.days };
    }
    if (op === "revoke") {
      if (input.id === s.id)
        throw Error("Dùng Đăng xuất để thoát thiết bị này.");
      remove.run(userId, input.id);
    } else if (op === "profile") {
      const display = String(input.display || "").trim();
      if (!display || display.length > 48)
        throw Error("Tên hiển thị cần từ 1 đến 48 ký tự.");
      sql("UPDATE users SET display_name=? WHERE user_id=?").run(
        display,
        userId,
      );
    } else if (op === "settings" || op === "password") {
      if (op === "password" || input.requireLocal !== !!u.require_local) {
        if (op === "settings" && !ctx.local)
          throw Error("Chỉ thay đổi đăng nhập localhost trên máy chủ.");
        await verify(req, u, input.current, u.username);
        if (!lookup(req, ctx)) return { signedIn: false };
      }
      if (op === "password") {
        await replacePassword(db, userId, input.password, u.hash);
        return { signedIn: false };
      }
      if (
        ![7, 30, 90].includes(input.days) ||
        typeof input.requireLocal !== "boolean"
      )
        throw Error("Cài đặt không hợp lệ.");
      transaction(db, () => {
        sql("UPDATE users SET days=?,require_local=? WHERE user_id=?").run(
          input.days,
          +input.requireLocal,
          userId,
        );
        if (input.requireLocal)
          sql("DELETE FROM sessions WHERE user_id=? AND automatic=1").run(
            userId,
          );
      });
      if (!lookup(req, ctx)) return { signedIn: false };
    } else if (!["login", "status"].includes(op))
      throw Error("Thao tác không hợp lệ");
    return info(account(), s, ctx);
  }
  function clean() {
    sql("DELETE FROM sessions WHERE expires<=?").run(Date.now());
    for (const [key, a] of attempts)
      if (a.until < Date.now()) attempts.delete(key);
  }
  return {
    handle,
    lookup,
    clean,
    options,
    isAdmin: (session) => session?.user_id === userId && !!account(),
  };
}
