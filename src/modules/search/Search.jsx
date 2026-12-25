import { preferences } from "../../client/preferences.js";
import React, { useState, useEffect, useRef } from "react";
import { names, intervals, defaults, boundary, criteria } from "./filter.js";
import { local, vn, signs, savedKey, json } from "./criteria.js";
import { Results } from "./Results.jsx";

export default function Search(props) {
  const [f, set] = useState(() => {
    try {
      return JSON.parse(preferences.getItem(savedKey)) || defaults();
    } catch {
      return defaults();
    }
  });
  const [state, update] = useState({}),
    [error, fail] = useState(""),
    [pending, wait] = useState(false),
    [now, tick] = useState(Date.now());
  const seq = useRef(0);
  const { job, result } = state;
  async function sync(op, filter) {
    const n = ++seq.current;
    if (op) wait(true);
    try {
      const next = await json(
        op ? "/action" : "/search",
        op
          ? {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Dashboard": "1",
              },
              body: JSON.stringify({ op, filter }),
            }
          : undefined,
      );
      if (n === seq.current) {
        update(next);
        if (op) fail("");
      }
    } catch (e) {
      if (n === seq.current) fail(e.message);
    } finally {
      if (op) wait(false);
    }
  }
  useEffect(() => {
    sync();
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => {
      clearInterval(timer);
      seq.current++;
    };
  }, []);
  useEffect(() => {
    if (pending) return;
    const t = setTimeout(() => sync(), job?.running ? 1400 : 12000);
    return () => clearTimeout(t);
  }, [state, pending, error]);
  useEffect(() => {
    preferences.setItem(savedKey, JSON.stringify(f));
  }, [f]);
  const last = boundary(f.frame, now);
  const change = (x) => {
    set({ ...f, ...x });
    fail("");
  };
  function edit(i, x) {
    change({ rules: f.rules.map((r, j) => (i === j ? { ...r, ...x } : r)) });
  }
  function start(e) {
    e.preventDefault();
    try {
      const filter = {
        ...f,
        target: Date.parse(f.date + ":00+07:00"),
        rules: f.rules.map((r) => ({
          ...r,
          value: r.value === "" ? (r.enabled ? NaN : 55) : +r.value,
        })),
      };
      sync("search", criteria(filter, now));
    } catch (err) {
      fail(err.message);
    }
  }
  const locked = !!job?.running || pending;
  return (
    <div className="report finder">
      <div className="brand">
        Tìm kiếm <span>/　Long/Short</span>
      </div>
      <div className="report-body">
        <form onSubmit={start}>
          <div className="row">
            <h2>Long/Short</h2>
            <span className="hint">Binance Futures · USDT Perpetual</span>
          </div>
          <fieldset disabled={locked}>
            <div className="timebar">
              <div className="segments">
                {Object.keys(intervals).map((frame) => (
                  <button
                    type="button"
                    key={frame}
                    aria-pressed={f.frame === frame}
                    onClick={() =>
                      change({
                        frame,
                        date: local(
                          boundary(
                            frame,
                            f.date ? Date.parse(f.date + ":00+07:00") : now,
                          ),
                        ),
                      })
                    }
                  >
                    {frame.replace("h", "H")}
                  </button>
                ))}
              </div>
              <label>
                <input
                  type="checkbox"
                  checked={f.latest}
                  onChange={(e) =>
                    change({
                      latest: e.target.checked,
                      date: f.date || local(last),
                    })
                  }
                />
                Kỳ đã đóng gần nhất
              </label>
              <input
                type="datetime-local"
                aria-label="Giờ Việt Nam"
                disabled={f.latest}
                max={local(last)}
                min={local(now - 30 * 86400000)}
                value={f.latest ? local(last) : f.date || ""}
                onChange={(e) => change({ date: e.target.value })}
              />
              <span>VN</span>
            </div>
            {!f.latest && (
              <p className="hint">
                Trong 30 ngày qua · Chọn giờ kết thúc kỳ.{" "}
                {f.frame === "4h"
                  ? "Các mốc 4H theo giờ VN là 03, 07, 11, 15, 19 và 23 giờ."
                  : ""}
              </p>
            )}
            <div className="rules headings">
              <span>Tiêu chí</span>
              <span>Hướng</span>
              <span>Điều kiện</span>
              <span>Giá trị</span>
            </div>
            {f.rules.map((r, i) => (
              <div className="rules" key={i}>
                <label>
                  <input
                    type="checkbox"
                    checked={r.enabled}
                    onChange={(e) => edit(i, { enabled: e.target.checked })}
                  />
                  {names[i]}
                </label>
                <select
                  aria-label={"Hướng " + names[i]}
                  className={r.side === "long" ? "green" : "red"}
                  disabled={!r.enabled}
                  value={r.side}
                  onChange={(e) => edit(i, { side: e.target.value })}
                >
                  <option value="long">LONG</option>
                  <option value="short">SHORT</option>
                </select>
                <select
                  aria-label={"Điều kiện " + names[i]}
                  disabled={!r.enabled}
                  value={r.op}
                  onChange={(e) => edit(i, { op: e.target.value })}
                >
                  {Object.entries(signs).map(([v, x]) => (
                    <option key={v} value={v}>
                      {x}
                    </option>
                  ))}
                </select>
                <div className="threshold">
                  <input
                    aria-label={"Ngưỡng " + names[i]}
                    disabled={!r.enabled}
                    required
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={r.value}
                    onChange={(e) => edit(i, { value: e.target.value })}
                  />
                  <span>%</span>
                </div>
              </div>
            ))}
            <div className="timebar mode">
              {["AND", "OR"].map((mode) => (
                <label key={mode}>
                  <input
                    type="radio"
                    name="mode"
                    checked={f.mode === mode}
                    onChange={() => change({ mode })}
                  />
                  {mode === "AND" ? "AND · Tất cả" : "OR · Ít nhất một"}
                </label>
              ))}
              <button
                className="run"
                disabled={!props.online || !f.rules.some((r) => r.enabled)}
              >
                Tìm kiếm
              </button>
              <button
                type="button"
                onClick={() => {
                  set(defaults());
                  fail("");
                }}
              >
                Đặt lại
              </button>
            </div>
          </fieldset>
          {job?.running && (
            <div className="scan-progress">
              <div className="row">
                <b>
                  {job.total
                    ? "Đang quét " + job.done + "/" + job.total + " coin"
                    : "Đang lấy danh sách coin…"}{" "}
                  · {job.matched} đạt
                </b>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => sync("stopSearch")}
                >
                  Dừng quét
                </button>
              </div>
              <progress max={job.total || 1} value={job.done} />
              <span>
                {vn(job.filter.target)} VN · {job.filter.frame} ·{" "}
                {job.blocked > now
                  ? "Tạm chờ Binance " +
                    Math.ceil((job.blocked - now) / 1000) +
                    " giây"
                  : "Bạn có thể chuyển tab khi đang quét."}
              </span>
            </div>
          )}
          {(error || job?.error) && (
            <div className="warn" role="alert">
              {error || job.error}
            </div>
          )}
        </form>
        {result ? (
          <Results key={result.at} data={result} {...props} />
        ) : (
          <div className="empty">
            Chưa có kết quả đã lưu. Mỗi lượt quét có thể mất vài phút.
          </div>
        )}
      </div>
    </div>
  );
}
