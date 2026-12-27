import React, { useState, useEffect } from "react";
import { useAccount } from "../account/session.js";
import { useOption } from "../../client/AccountOptions.jsx";
import { defaults, settings } from "./model.js";

async function api(op, data = {}) {
  const r = await fetch("/action", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Dashboard": "1" },
    body: JSON.stringify({ op, ...data }),
  });
  const json = await r.json();
  if (!r.ok) throw Error(json.error || "Phiên đã hết hạn.");
  return json;
}
function Credentials({ choose }) {
  const { user } = useAccount();
  const [state, set] = useState(null),
    [mode, pick] = useState("DEMO"),
    [msg, note] = useState(""),
    [busy, lock] = useState(false),
    [show, toggle] = useState(false);
  useEffect(() => {
    api("trading", { action: "status" })
      .then((v) => {
        set(v);
        pick(v.mode || "DEMO");
      })
      .catch((e) => note(e.message));
  }, []);
  const saved = state?.saved[mode],
    disabled = busy || !state?.ready || user.initial;
  async function submit(e) {
    e.preventDefault();
    const action = e.nativeEvent.submitter?.value;
    if (disabled || !action) return;
    const f = e.currentTarget;
    const { key, secret, password } = Object.fromEntries(new FormData(f));
    if (
      action === "remove" &&
      !confirm("Gỡ API " + mode + "? Vị thế và lệnh trên sàn vẫn giữ nguyên.")
    )
      return;
    lock(true);
    note("");
    try {
      const next = await api("trading", {
        action,
        mode,
        password,
        revision: state.revision,
        ...(action === "remove" ? {} : { key, secret }),
      });
      set(next);
      if (action !== "check") f.reset();
      toggle(false);
      const detected = next.multi ? " Multi-Assets · CROSS." : " Single Asset.";
      note(
        action === "check"
          ? "Kết nối " +
              mode +
              " thành công." +
              detected +
              " Tài khoản đang dùng chưa thay đổi."
          : action === "save"
            ? "Đã lưu và chọn " + mode + "." + detected
            : "Đã gỡ API " + mode + ".",
      );
    } catch (e) {
      note(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <form
      className="trade-api exchange-form"
      autoComplete="off"
      onSubmit={submit}
    >
      <div className="trade-between">
        <h2>
          Binance Futures{" "}
          <small className="demo-badge" data-mode={mode}>
            {mode}
          </small>
        </h2>
        <label className="demo-choice">
          <input
            type="checkbox"
            checked={mode === "DEMO"}
            disabled={busy || !state}
            onChange={(e) => {
              pick(e.target.checked ? "DEMO" : "REAL");
              toggle(false);
              note("");
            }}
          />{" "}
          Demo
        </label>
      </div>
      <p>
        {state?.mode
          ? "Đang dùng " + state.mode + ". "
          : "Chưa chọn tài khoản. "}
        {saved ? "Để trống cả hai ô API để dùng lại khóa " + mode + ". " : ""}
        {mode === "REAL" ? (
          <strong className="SHORT">Lưu REAL để giao dịch tiền thật.</strong>
        ) : (
          "Lệnh DEMO gửi đến Binance Demo bằng tiền ảo."
        )}
      </p>
      {user.initial && (
        <button type="button" onClick={() => choose("security")}>
          Đổi mật khẩu Admin mặc định
        </button>
      )}
      {state && !state.ready && <p>Cần TRADING_MASTER_KEY trên máy chủ.</p>}
      <div className="trade-fields" key={mode}>
        <label>
          BINANCE_API_KEY
          <input
            name="key"
            type="password"
            autoComplete="new-password"
            disabled={disabled}
            placeholder={saved ? "Đã lưu · Nhập để thay" : "API Key " + mode}
          />
        </label>
        <label>
          BINANCE_API_SECRET
          <div className="trade-between">
            <input
              name="secret"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              disabled={disabled}
              placeholder={"API Secret " + mode}
            />
            <button type="button" onClick={() => toggle(!show)}>
              {show ? "Ẩn" : "Hiện"}
            </button>
          </div>
        </label>
        <label>
          Mật khẩu web
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            required
            disabled={disabled}
            placeholder="Xác nhận quyền Admin"
          />
        </label>
      </div>
      <div className="trade-buttons live-controls">
        <button value="check" disabled={disabled}>
          Kiểm tra kết nối
        </button>
        <button value="save" className="save-alert" disabled={disabled}>
          Lưu tài khoản {mode}
        </button>
        <button value="remove" className="red" disabled={disabled || !saved}>
          Gỡ kết nối
        </button>
        <span role="status">{busy ? "Đang xử lý…" : msg}</span>
      </div>
    </form>
  );
}

function TradingBot() {
  const [state, set] = useState(null),
    [msg, note] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    api("tradeBotView")
      .then(set)
      .catch((e) => note(e.message));
  }, []);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget,
      op = e.nativeEvent.submitter?.value;
    if (!op || busy) return;
    lock(true);
    note("");
    try {
      const data = Object.fromEntries(new FormData(form));
      const result = await api(
        op,
        op === "tradeBotTest"
          ? {}
          : { ...data, redirect: data.redirect === "on" },
      );
      set(result);
      note(op === "tradeBotTest" ? "Đã gửi thử." : "Đã lưu bot riêng.");
      form.reset();
    } catch (e) {
      note(e.message);
    } finally {
      lock(false);
      form.elements.password.value = "";
    }
  }
  return (
    <form className="trade-api" onSubmit={submit} autoComplete="off">
      <h2>Telegram · Trading</h2>
      <p>
        {state?.locked
          ? "Không thể giải mã bot. Kiểm tra TRADING_MASTER_KEY."
          : state?.configured
            ? "Đang dùng bot riêng cho Trading."
            : "Chưa có bot riêng. Trading dùng kênh chung nếu đã bật."}{" "}
        {state && !state.ready
          ? "Cần TRADING_MASTER_KEY để lưu bot riêng."
          : ""}
      </p>
      <div className="trade-fields">
        <label>
          Bot Token
          <input
            name="token"
            autoComplete="new-password"
            type="password"
            placeholder={
              state?.configured ? "Để trống để giữ token" : "Token bot Trading"
            }
          />
        </label>
        <label>
          Chat ID
          <input
            key={state?.channel}
            defaultValue={state?.channel}
            name="channel"
            placeholder="ID hoặc @username"
          />
        </label>
        <label>
          Mật khẩu web
          <input
            type="password"
            autoComplete="current-password"
            name="password"
            placeholder="Xác nhận khi lưu"
          />
        </label>
      </div>
      <div className="trade-buttons">
        <button
          value="tradeBotSave"
          disabled={!state?.ready || state.locked || busy}
          className="save-alert"
        >
          Lưu bot riêng
        </button>
        <button
          value="tradeBotTest"
          disabled={!state?.configured || state.locked || busy}
        >
          Gửi thử bot đã lưu
        </button>
        <label>
          <input style={{ width: "auto" }} type="checkbox" name="redirect" />{" "}
          Chuyển cả tin Trading đang chờ sang bot mới
        </label>
        <span role="status">{msg}</span>
      </div>
    </form>
  );
}
export function TradingSettings({ choose }) {
  const [saved, update] = useOption("tradeDefaults", defaults);
  const [draft, set] = useState(null),
    [msg, note] = useState("");
  const v = draft || { ...defaults, ...saved };
  function choice(key, label, items) {
    return (
      <label>
        {label}
        <select
          aria-label={label}
          value={v[key]}
          onChange={(e) => patch(key, e.target.value)}
        >
          {items.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    );
  }
  const patch = (k, x) => {
    set({ ...v, [k]: x });
    note("");
  };
  function field(k, label, suffix = "") {
    return (
      <label>
        {label}
        <span>
          <input
            type="number"
            step="any"
            value={v[k]}
            onChange={(e) =>
              patch(k, e.target.value === "" ? "" : +e.target.value)
            }
          />
          {suffix}
        </span>
      </label>
    );
  }
  return (
    <div className="trading-settings">
      <Credentials choose={choose} />

      <TradingBot />
      <div className="trade-columns">
        <section>
          <h2>Thông số mặc định</h2>
          {choice("marginMode", "Ký quỹ · Single Asset", ["CROSS", "ISOLATED"])}
          <label>
            Ký quỹ · Multi-Assets<b>CROSS</b>
          </label>
          {field("margin", "Ký quỹ", "USDT")}
          {field("leverage", "Đòn bẩy", "×")}
          {choice("tpType", "Loại Take Profit", ["Limit", "Market"])}
          {field("tp", "Take Profit", "%")}
          {choice("slType", "Loại Stop Loss", ["Limit", "Market"])}
          {field("sl", "Stop Loss", "%")}
        </section>
        <section>
          <h2>Giới hạn và xác nhận</h2>
          {field("maxMargin", "Ký quỹ tối đa mỗi lệnh", "USDT")}
          {field("maxTrades", "Số lượt tối đa")}
          {field("minutes", "Nhắc TP", "phút")}
          {[
            ["confirm", "Xác nhận trước khi đặt lệnh DEMO"],
            ["telegram", "Thông báo Telegram"],
            ["notifyEntry", "Khi khớp lệnh"],
            ["notifyTP", "Khi chốt lời"],
            ["notifySL", "Khi cắt lỗ"],
            ["notifyClose", "Khi đóng thủ công"],
          ].map(([k, l]) => (
            <label key={k}>
              {l}
              <button
                role="switch"
                aria-label={l}
                aria-checked={v[k]}
                className="switch"
                onClick={() => patch(k, !v[k])}
              >
                {v[k] ? "ON" : "OFF"}
                <span />
              </button>
            </label>
          ))}
        </section>
      </div>
      <p>
        Bật Thông báo Telegram và chọn các sự kiện cần nhận. Bot riêng hoạt động
        độc lập với thông báo chung. Mốc nhắc TP chỉ lưu tùy chọn.
      </p>
      <div className="trade-buttons">
        <button
          onClick={() => {
            set(defaults);
            note("");
          }}
        >
          Đặt lại
        </button>
        <button
          className="save-alert"
          onClick={() => {
            try {
              update(settings(v));
              set(null);
              note("Đã áp dụng tùy chọn.");
            } catch (e) {
              note(e.message);
            }
          }}
        >
          Lưu cài đặt
        </button>
        <span role="status">{msg}</span>
      </div>
    </div>
  );
}
