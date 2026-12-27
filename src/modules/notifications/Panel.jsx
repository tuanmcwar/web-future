import React, { useState, useEffect } from "react";
import { call, booleanFields, labels } from "./settings-api.js";
import { choices, defaults, kinds, titles } from "./notice-options.js";

function Panel({ scope, active }) {
  const web = scope === "web",
    flag = web ? "web" : "enabled",
    types = web ? "webTypes" : "tgTypes";
  const [draft, set] = useState(),
    [state, status] = useState(),
    [note, say] = useState(""),
    [busy, lock] = useState(false),
    [dirty, mark] = useState(false);
  useEffect(() => {
    if (!active) return;
    let dead = false;
    async function load() {
      try {
        const data = await call("noticeView");
        if (!dead) {
          status(data);
          set((v) => v || { ...data, token: "" });
        }
      } catch (e) {
        if (!dead) say(e.message);
      }
    }
    load();
    const id = setInterval(load, 5000);
    return () => {
      if (web) window.dispatchEvent(new Event("endPreview"));
      dead = true;
      clearInterval(id);
    };
  }, [active]);
  function change(v) {
    set({
      ...draft,
      ...v,
      ...("channel" in v ? { redirectPending: false } : {}),
    });
    mark(true);
    say("");
  }
  async function run(op) {
    lock(true);
    say("");
    try {
      const data = await call(
        op,
        op === "noticeTest"
          ? undefined
          : web
            ? {
                scope,
                web: draft.web,
                webTypes: draft.webTypes,
                display: draft.display,
              }
            : {
                scope,
                enabled: draft.enabled,
                token: draft.token,
                channel: draft.channel,
                tgTypes: draft.tgTypes,
                candles: draft.candles,
                redirectPending: draft.redirectPending,
              },
      );
      status(data);
      set({ ...data, token: "" });
      mark(false);
      say(op === "noticeSave" ? "Đã lưu cài đặt" : "Đã gửi tin thử vào kênh");
    } catch (e) {
      say(e.message);
    } finally {
      lock(false);
    }
  }
  if (!draft) return <p>{note || "Đang tải…"}</p>;
  const d = draft.display,
    selected = draft[types],
    all = selected.length === kinds.length;
  function update(v) {
    change({ display: { ...d, ...v } });
  }
  function preview() {
    const samples = selected.map((kind, j) => ({
      kind,
      t: Math.floor(Date.now() / 900000) * 900000,
      frame: kind === "price" ? "1h" : "15m",
      symbols: j === 0 ? "GMXUSDT,BARDUSDT,DIAUSDT,BTCUSDT,ETHUSDT" : "BTCUSDT",
      display: d,
      preview: true,
    }));
    window.dispatchEvent(new CustomEvent("notices", { detail: samples }));
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("noticeSave");
      }}
    >
      <div className="row">
        <h2>{web ? "Thông báo nổi trên website" : "Thông báo Telegram"}</h2>
        <button
          type="button"
          className="switch"
          role="switch"
          aria-checked={draft[flag]}
          onClick={() => change({ [flag]: !draft[flag] })}
        >
          {draft[flag] ? "Bật" : "Tắt"}
          <span />
        </button>
      </div>
      <p>
        {web
          ? "Chỉ hiện khi đang xem website. Xem thử dùng dữ liệu mẫu."
          : "Mỗi coin một tin nhắn. Chỉ Basis Recovery gửi kèm ảnh."}
      </p>
      {!web && (
        <>
          {" "}
          <div className="tg-fields">
            <label>
              Bot Token
              <input
                type="password"
                autoComplete="new-password"
                placeholder={
                  draft.hasToken
                    ? "Đã lưu · Để trống để giữ nguyên"
                    : "Nhập token từ @BotFather"
                }
                value={draft.token}
                onChange={(e) => change({ token: e.target.value })}
              />
            </label>
            <label>
              Kênh Telegram
              <input
                placeholder="-100… hoặc @tenkenh"
                value={draft.channel}
                onChange={(e) => change({ channel: e.target.value })}
              />
            </label>
            <label>
              Biểu đồ Recovery
              <select
                value={draft.candles}
                onChange={(e) => change({ candles: +e.target.value })}
              >
                {[20, 30, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n} nến · 15m
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p>
            Thêm bot làm quản trị viên có quyền đăng bài. Token được lưu trong
            cơ sở dữ liệu. Giữ kín token và bản sao lưu.
          </p>
          {draft.channel.trim() !== state.channel &&
            state.pending + state.failed > 0 && (
              <p>
                <label>
                  <input
                    type="checkbox"
                    checked={!!draft.redirectPending}
                    onChange={(e) =>
                      change({ redirectPending: e.target.checked })
                    }
                  />{" "}
                  Chuyển các tin chờ gửi và tin lỗi sang kênh mới
                </label>
              </p>
            )}
        </>
      )}
      <div className="channel-types">
        <div className="row">
          <h3>
            Loại thông báo{" "}
            <small>
              {selected.length}/{kinds.length}
            </small>
          </h3>
          <label>
            <input
              type="checkbox"
              ref={(el) => {
                if (el) el.indeterminate = !all && selected.length > 0;
              }}
              checked={all}
              onChange={(e) =>
                change({ [types]: e.target.checked ? kinds : [] })
              }
            />
            Chọn tất cả
          </label>
        </div>
        <div className="kind-grid">
          {kinds.map((k) => (
            <div key={k}>
              <label>
                <input
                  type="checkbox"
                  checked={selected.includes(k)}
                  onChange={(e) =>
                    change({
                      [types]: e.target.checked
                        ? [...selected, k]
                        : selected.filter((x) => x !== k),
                    })
                  }
                />
                {titles[k]}
              </label>
              {web && (
                <input
                  type="color"
                  title={"Màu viền " + titles[k]}
                  aria-label={"Màu viền " + titles[k]}
                  value={d.colors[k]}
                  onChange={(e) =>
                    update({ colors: { ...d.colors, [k]: e.target.value } })
                  }
                />
              )}
            </div>
          ))}
        </div>
        <p>
          {!selected.length ? "Không có loại nào được chọn. " : ""}Bỏ chọn vẫn
          giữ lịch sử và tiếp tục quét.{web ? " Bấm ô màu để đổi viền." : ""}
        </p>
      </div>
      {web && (
        <>
          <div className="row">
            <h3>Tùy chỉnh hiển thị</h3>
            <button
              type="button"
              className="reset-appearance"
              onClick={() => update(defaults)}
            >
              Khôi phục mặc định
            </button>
          </div>
          <div className="tg-fields web-fields">
            {Object.entries(choices).map(([key, opts]) => (
              <label key={key}>
                {labels[key]}
                <select
                  value={d[key]}
                  onChange={(e) =>
                    update({
                      [key]:
                        typeof d[key] === "number"
                          ? +e.target.value
                          : e.target.value,
                    })
                  }
                >
                  {Object.entries(opts).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Độ hiển thị · {d.opacity}%
              <input
                type="range"
                min="30"
                max="100"
                step="5"
                value={d.opacity}
                onChange={(e) => update({ opacity: +e.target.value })}
              />
            </label>
          </div>
          <div className="web-flags">
            {Object.entries(booleanFields).map(([k, label]) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={d[k]}
                  onChange={(e) => update({ [k]: e.target.checked })}
                />
                {label}
              </label>
            ))}
          </div>
        </>
      )}
      <div className="row tg-footer">
        <span role="status">
          {note ||
            (dirty
              ? "Có thay đổi chưa lưu"
              : web
                ? ""
                : "Chờ gửi " +
                  state.pending +
                  " · Lỗi " +
                  state.failed +
                  (state.last
                    ? " · Đã gửi " +
                      new Date(state.last).toLocaleTimeString("vi-VN", {
                        timeZone: "Asia/Ho_Chi_Minh",
                      }) +
                      " VN"
                    : ""))}
        </span>
        <div>
          {web ? (
            <button type="button" disabled={!selected.length} onClick={preview}>
              Xem thử
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || dirty || !state.hasToken || !state.channel}
              onClick={() => run("noticeTest")}
            >
              Gửi thử
            </button>
          )}{" "}
          <button disabled={busy} className="save-alert">
            Lưu cài đặt
          </button>
        </div>
      </div>
      {!web && state.error && (
        <p className="warn">
          {state.error} · Lưu lại khi bật để thử lại các tin lỗi.
        </p>
      )}
    </form>
  );
}

export { Panel };
