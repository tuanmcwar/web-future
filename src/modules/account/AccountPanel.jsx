import React, { useState } from "react";
import { useAccount } from "./session.js";
import { Secret } from "./Secret.jsx";

export function AccountPanel({ tab, choose }) {
  const { user: u, run } = useAccount();
  const [msg, say] = useState(""),
    [busy, lock] = useState(false),
    [local, requireLogin] = useState(u.requireLocal),
    [confirm, ask] = useState(false);
  async function act(op, data = {}) {
    lock(true);
    say("");
    try {
      await run(op, data);
      say(op === "revoke" ? "Đã đăng xuất thiết bị." : "Đã lưu thay đổi.");
    } catch (e) {
      say(e.message);
    } finally {
      lock(false);
    }
  }
  function submit(op) {
    return (e) => {
      e.preventDefault();
      const fields = Object.fromEntries(new FormData(e.currentTarget));
      if (op === "password" && fields.password !== fields.repeat)
        return say("Hai mật khẩu mới chưa khớp.");
      if (op === "settings") {
        fields.days = Number(fields.days);
        fields.requireLocal = local;
      }
      act(op, fields);
    };
  }
  const save = (
    <button className="auth-primary" disabled={busy}>
      Lưu thay đổi
    </button>
  );
  return (
    <div className="account-panel">
      {msg && <div role="status">{msg}</div>}
      {tab === "profile" ? (
        <form className="auth-box" onSubmit={submit("profile")}>
          <h2>Tài khoản</h2>
          <div className="auth-grid">
            <label>
              Tên hiển thị
              <input
                name="display"
                maxLength={48}
                defaultValue={u.display}
                required
              />
            </label>
            <label>
              Tên đăng nhập
              <input value={u.username} readOnly />
            </label>
            <label>
              Vai trò
              <input
                value={u.role === "admin" ? "Administrator" : "User"}
                readOnly
              />
            </label>
            <label>
              User ID
              <input value={u.id} readOnly />
            </label>
          </div>
          <div className="row">
            <button type="button" onClick={() => choose("security")}>
              Đổi mật khẩu
            </button>
            {save}
          </div>
        </form>
      ) : (
        <>
          <form className="auth-box" onSubmit={submit("settings")}>
            <h2>Đăng nhập</h2>
            <div className="auth-grid">
              <label>
                Ghi nhớ khi đăng nhập lần tới
                <select name="days" defaultValue={u.days}>
                  {[7, 30, 90].map((n) => (
                    <option value={n} key={n}>
                      {n} ngày
                    </option>
                  ))}
                </select>
              </label>
              <label className="auth-check">
                <input
                  disabled={!u.local}
                  type="checkbox"
                  checked={local}
                  onChange={(e) => requireLogin(e.target.checked)}
                />
                Yêu cầu đăng nhập trên localhost
              </label>
            </div>
            {!local && (
              <p className="auth-warning">
                Mọi người dùng trình duyệt mới trên máy này có thể vào quyền
                Admin. Thiết bị bên ngoài vẫn cần đăng nhập.
              </p>
            )}
            {local !== u.requireLocal && (
              <Secret label="Xác nhận mật khẩu hiện tại" name="current" />
            )}
            <div className="row">
              <span>
                {u.automatic
                  ? "Đang truy cập tự động qua localhost"
                  : "Cho phép nhiều thiết bị cùng lúc"}
              </span>
              {save}
            </div>
          </form>
          <form className="auth-box" onSubmit={submit("password")}>
            <h2>Đổi mật khẩu</h2>
            {u.initial && (
              <p className="auth-warning">
                Đang dùng mật khẩu mặc định. Hãy đổi trước khi truy cập từ bên
                ngoài.
              </p>
            )}
            <div className="auth-grid">
              <Secret label="Mật khẩu hiện tại" name="current" />
              <Secret
                label="Mật khẩu mới · 12–128 ký tự"
                name="password"
                auto="new-password"
                fresh
              />
              <Secret
                label="Nhập lại mật khẩu mới"
                name="repeat"
                auto="new-password"
                fresh
              />
            </div>
            <div className="row">
              <span>
                Đổi mật khẩu sẽ đăng xuất mọi thiết bị và bật lại đăng nhập
                localhost.
              </span>
              <button disabled={busy}>Đổi mật khẩu</button>
            </div>
          </form>
          <section className="auth-box">
            <div className="row">
              <h2>Thiết bị đang đăng nhập · {u.sessions.length}</h2>
              <button
                className="logout-all"
                disabled={busy}
                onClick={() => ask(!confirm)}
              >
                {confirm ? "Hủy" : "Đăng xuất tất cả"}
              </button>
            </div>
            {confirm && (
              <div className="row">
                <strong>Đăng xuất cả thiết bị hiện tại?</strong>
                <button className="logout-all" onClick={() => act("logoutAll")}>
                  Xác nhận
                </button>
              </div>
            )}
            {u.sessions.map((s) => (
              <div className="row device-line" key={s.id}>
                <div>
                  <strong>{s.device}</strong>
                  <p>
                    Hoạt động gần nhất ·{" "}
                    {new Date(s.last_seen).toLocaleString("vi-VN", {
                      timeZone: "Asia/Ho_Chi_Minh",
                    })}{" "}
                    VN{s.automatic ? " · Tự động" : ""}
                  </p>
                </div>
                {s.current ? (
                  <span className="green">Thiết bị hiện tại</span>
                ) : (
                  <button
                    disabled={busy}
                    onClick={() => act("revoke", { id: s.id })}
                  >
                    Đăng xuất thiết bị
                  </button>
                )}
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
