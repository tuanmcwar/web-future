import React, { useState, useEffect, useRef } from "react";
import { AccountOptions } from "../../client/AccountOptions.jsx";
import { selectOwner } from "../../client/preferences.js";
import { Account, post } from "./session.js";
import { Secret } from "./Secret.jsx";

export function Gate({ children }) {
  const [user, set] = useState(null),
    [msg, note] = useState(""),
    [busy, lock] = useState(false);
  const rev = useRef(0);
  async function run(op, fields) {
    const id = ++rev.current;
    const data = await post(op, fields);
    if (id !== rev.current) return;
    if (data.signedIn) selectOwner(data.id);
    set(data);
    if (!data.signedIn)
      note(
        op === "password"
          ? "Đã đổi mật khẩu. Hãy đăng nhập lại."
          : op === "logout" || op === "logoutAll"
            ? "Đã đăng xuất."
            : "",
      );
  }
  useEffect(() => {
    const refresh = () =>
      run("status").catch((e) => {
        note(e.message);
        set((x) => x || { signedIn: false });
      });
    refresh();
    const expired = () => {
      rev.current++;
      set({ signedIn: false });
      note("Phiên đã kết thúc. Hãy đăng nhập lại.");
    };
    window.addEventListener("session-ended", expired);
    return () => window.removeEventListener("session-ended", expired);
  }, []);
  useEffect(() => {
    if (!user?.signedIn) return;
    const check = () => run("status").catch(() => {});
    const timer = setInterval(check, 30000);
    window.addEventListener("online", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", check);
    };
  }, [user?.signedIn]);
  if (user?.signedIn)
    return (
      <Account.Provider value={{ user, run }}>
        <AccountOptions key={user.id} snapshot={user.options}>
          {children}
        </AccountOptions>
      </Account.Provider>
    );
  async function login(e) {
    e.preventDefault();
    lock(true);
    note("");
    const f = new FormData(e.currentTarget);
    try {
      await run("login", {
        username: f.get("username").trim(),
        password: f.get("password"),
        remember: f.has("remember"),
      });
    } catch (e) {
      note(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <div className="login-screen">
      <form className="auth-box" onSubmit={login}>
        <div className="future-logo">
          <svg
            viewBox="0 0 32 32"
            width="38"
            height="38"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          >
            <path d="M6 23V12m6 11V6m6 17v-8m6 8V9M4 27h23" />
          </svg>
          Future
        </div>
        <h1>Đăng nhập</h1>
        {!user ? (
          <p>Đang kết nối…</p>
        ) : (
          <>
            <label>
              Tên đăng nhập
              <input
                name="username"
                autoFocus
                autoComplete="username"
                required
                maxLength={64}
              />
            </label>
            <Secret name="password" label="Mật khẩu" />
            <label className="auth-check">
              <input type="checkbox" name="remember" defaultChecked />
              Ghi nhớ đăng nhập
              {user.days ? " trong " + user.days + " ngày" : ""}
            </label>
            {msg && <p role="alert">{msg}</p>}
            <button className="auth-primary" disabled={busy}>
              {busy ? "Đang kiểm tra…" : "Đăng nhập"}
            </button>
            <details>
              <summary>Quên mật khẩu?</summary>Trên máy chủ, mở thư mục Future
              và chạy <code>npm run reset-password</code>.
            </details>
          </>
        )}
        <a
          style={{ fontSize: 12, color: "var(--muted)", textAlign: "center" }}
          href="/credits"
        >
          Thông tin thư viện
        </a>
      </form>
    </div>
  );
}
