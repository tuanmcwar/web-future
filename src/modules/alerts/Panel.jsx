import { frames, label } from "../../shared/frames.js";
import React, { useState, useEffect, useRef } from "react";
import { clock, day } from "./format.js";
import { DepthEntry, Entry } from "./Entries.jsx";

function Panel({ nodes, busy, addCoin, removeCoin, depth }) {
  const Row = depth ? DepthEntry : Entry;
  const [data, set] = useState(null),
    [form, edit] = useState(null),
    [msg, note] = useState(""),
    [error, fail] = useState(""),
    [now, tick] = useState(Date.now()),
    [page, go] = useState(0);
  const offset = useRef(0),
    seq = useRef(0),
    saving = useRef(false);
  async function fetchData(save = false) {
    if (saving.current) return;
    saving.current = save;
    const id = ++seq.current;
    try {
      const r = await fetch(
        save
          ? "/action"
          : (depth ? "/depth-alerts?page=" : "/alerts?page=") + page,
        save
          ? {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Dashboard": "1",
              },
              body: JSON.stringify({
                op: depth ? "depthSettings" : "priceSettings",
                rule: { ...form, threshold: Number(form.threshold) },
              }),
            }
          : undefined,
      );
      const d = await r.json();
      if (id !== seq.current) return;
      if (!r.ok) throw Error(d.error);
      offset.current = d.now - Date.now();
      tick(d.now);
      set(d);
      edit((v) => (save || !v ? d.rule : v));
      fail("");
      if (save) {
        go(0);
        note("Đã lưu cài đặt");
      }
    } catch (e) {
      if (id === seq.current) fail(e.message);
    } finally {
      if (save) saving.current = false;
    }
  }
  useEffect(() => {
    fetchData();
    const update = () => fetchData();
    window.addEventListener("alert-change", update);
    const a = setInterval(update, 3000),
      b = setInterval(() => tick(Date.now() + offset.current), 1000);
    return () => {
      window.removeEventListener("alert-change", update);
      clearInterval(a);
      clearInterval(b);
      seq.current++;
    };
  }, [page]);
  function change(x) {
    edit({ ...form, ...x });
    note("");
  }
  const groups = new Map();
  for (const r of data?.rows || []) {
    const key = r.t + "-" + r.frame + (r.snapshot ? "-snapshot" : "");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  const pages = data?.pages || 1,
    index = data?.page || 0;
  const left = Math.max(0, Math.ceil((data?.next - now) / 1000));
  return (
    <div className="report-body">
      {error && <div className="warn">{error}</div>}
      {form && data && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchData(true);
            }}
          >
            <div className="row">
              {depth ? (
                <h2>Cảnh báo Order Book</h2>
              ) : (
                <h2>
                  Giá {form.direction === "up" ? "tăng" : "giảm"} trong nến{" "}
                  {label(form.frame)}
                </h2>
              )}
              <button
                className="switch"
                type="button"
                role="switch"
                aria-checked={form.enabled}
                onClick={() => change({ enabled: !form.enabled })}
              >
                {form.enabled ? "Bật" : "Tắt"} <span />
              </button>
            </div>
            <div className="alert-config">
              {depth ? (
                <>
                  <label>
                    Phạm vi<div>Coin đang theo dõi · 15m</div>
                  </label>
                  <label>
                    Dữ liệu
                    <select
                      value={form.mode}
                      onChange={(e) => change({ mode: e.target.value })}
                    >
                      <option value="snapshot">Snapshot</option>
                      <option value="average">Average</option>
                    </select>
                  </label>
                  <label>
                    Hướng
                    <select
                      value={form.direction}
                      onChange={(e) => change({ direction: e.target.value })}
                    >
                      <option value="both">BUY &amp; SELL</option>
                      <option value="buy">BUY</option>
                      <option value="sell">SELL</option>
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <label>
                    Phạm vi quét<div>Tất cả USDT Perpetual</div>
                  </label>
                  <label>
                    Khung nến
                    <select
                      value={form.frame}
                      onChange={(e) => change({ frame: e.target.value })}
                    >
                      {Object.keys(frames).map((f) => (
                        <option key={f} value={f}>
                          {label(f)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Điều kiện
                    <select
                      value={form.direction}
                      onChange={(e) => change({ direction: e.target.value })}
                    >
                      <option value="up">Tăng &gt;</option>
                      <option value="down">Giảm &gt;</option>
                    </select>
                  </label>
                </>
              )}
              <label>
                Ngưỡng (%)
                <input
                  type="number"
                  required
                  step="any"
                  min="0"
                  max="100000"
                  value={form.threshold}
                  onChange={(e) => change({ threshold: e.target.value })}
                />
              </label>
              <button className="save-alert">Lưu cài đặt</button>
            </div>
            <div className="alert-live" role="status">
              {depth ? (
                <>
                  {data.rule.enabled ? (
                    <>
                      <span
                        className={
                          data.market.ready &&
                          data.market.ready === data.market.total
                            ? "green"
                            : "pending"
                        }
                      >
                        {data.market.total
                          ? "● Đồng bộ " +
                            data.market.ready +
                            "/" +
                            data.market.total +
                            " coin"
                          : "● Chưa theo dõi coin"}
                      </span>
                      <span>Độ sâu ±5%</span>
                      <span>
                        {data.rule.mode === "average"
                          ? "Average · 900/900 mẫu mỗi kỳ"
                          : "Snapshot"}{" "}
                        · Hai mốc liên tiếp đổi dấu và vượt ngưỡng · Không gia
                        hạn
                      </span>
                    </>
                  ) : (
                    <span>Đã tắt cảnh báo Order Book</span>
                  )}
                </>
              ) : data.rule.enabled ? (
                <>
                  <span
                    className={
                      data.connected && data.connected === data.total
                        ? "green"
                        : "pending"
                    }
                  >
                    {data.connected === data.total && data.total
                      ? "● WebSocket đã kết nối"
                      : data.total
                        ? "● WebSocket đang kết nối · REST dự phòng"
                        : "● Chưa theo dõi coin coin"}
                  </span>
                  <span>
                    {label(data.rule.frame)} · {data.connected}/{data.total}{" "}
                    coin đã đăng ký
                  </span>
                  <span>
                    {data.rule.frame === "1h"
                      ? "Đóng nến · Tự thêm hoặc gia hạn 12 giờ"
                      : "Chỉ báo khi đóng nến"}
                  </span>
                </>
              ) : (
                <span>Đã tắt cảnh báo</span>
              )}
              <span className="green">{msg}</span>
            </div>
          </form>
          <section>
            <div className="row">
              <h3>Lịch sử cảnh báo</h3>
              <span className="keep">Lưu 7 ngày</span>
            </div>
            <div className="alert-status">
              {data.rule.at
                ? "Kiểm tra xong lúc " + clock(data.rule.at) + " VN　·　"
                : ""}
              {!data.rule.enabled
                ? "Đang tắt"
                : data.running
                  ? "REST đang kiểm tra · " +
                    data.done +
                    "/" +
                    data.total +
                    " coin"
                  : (depth ? "Kiểm tra lúc " : "Nến đóng lúc ") +
                    clock(data.next) +
                    " VN　·　Còn " +
                    Math.floor(left / 60) +
                    " phút " +
                    (left % 60) +
                    " giây"}
            </div>
            {!depth && data.rows.some((r) => r.full) && (
              <div className="warn">
                Có cảnh báo 1H chưa tự thêm được vì đã đủ 50 coin. Dùng nút +
                sau khi có chỗ trống.
              </div>
            )}
            {depth && data.market.previous && (
              <div className="market-result">
                {data.market.previous.missed ? (
                  "Đã lỡ mốc " +
                  clock(data.market.previous.end) +
                  " VN · Không quét bù"
                ) : (
                  <>
                    Quét lúc {clock(data.market.previous.at)} VN · Đã kiểm tra{" "}
                    {data.market.previous.complete}/{data.market.previous.total}{" "}
                    coin · Bỏ qua {data.market.previous.skipped} coin ·{" "}
                    {data.market.previous.hits} cảnh báo
                    {data.market.previous.limited > 0
                      ? " · " +
                        data.market.previous.limited +
                        " coin thiếu độ sâu ±5%"
                      : ""}
                  </>
                )}
              </div>
            )}
            {data.error && (
              <div className="warn">
                {data.failures > 0 ? data.failures + " mã lỗi · " : ""}
                {data.error}
              </div>
            )}
            {!groups.size && (
              <p className="empty">
                {data.running
                  ? "Đang kiểm tra nến " + label(data.rule.frame) + "…"
                  : depth && data.rule.enabled && !data.market.previous
                    ? "Chờ mốc quét tiếp theo. Chỉ kiểm tra các sổ lệnh đã đồng bộ."
                    : "Chưa có cảnh báo đã lưu."}
              </p>
            )}
            {[...groups].map(([key, list]) => {
              const { t, frame, snapshot, at } = list[0],
                start = t - frames[frame];
              return (
                <div key={key} data-hit={t + "-" + frame}>
                  <div className="row group-time">
                    <b>
                      {snapshot ? (
                        <>
                          {day(at ?? t)} · {clock(at ?? t)} VN
                        </>
                      ) : (
                        <>
                          {depth ? "Average " : ""}
                          {label(frame)} · {day(start)}
                          {" · "}
                          {clock(start).slice(0, 5)} →{" "}
                          {day(t) !== day(start) ? day(t) + " " : ""}
                          {clock(t).slice(0, 5)} VN
                        </>
                      )}
                    </b>
                    <span>{list.length} coin</span>
                  </div>
                  <div
                    className="alert-grid"
                    role="region"
                    aria-label={"Cảnh báo " + day(t) + " " + clock(t)}
                    tabIndex={0}
                  >
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">Coin</th>
                          {depth ? (
                            <>
                              <th scope="col">BUY{!snapshot && " Avg"}</th>
                              <th scope="col">SELL{!snapshot && " Avg"}</th>
                              <th scope="col">Tín hiệu</th>
                              <th scope="col">Imbalance trước → hiện tại</th>
                            </>
                          ) : (
                            <>
                              <th scope="col">
                                {list.every((x) => x.change > 0)
                                  ? "Giá tăng"
                                  : list.every((x) => x.change < 0)
                                    ? "Giá giảm"
                                    : "Biến động"}
                              </th>
                              <th scope="col">Volume USDT</th>
                              <th scope="col">Buy / Sell</th>
                              <th scope="col">Delta/Vol</th>
                            </>
                          )}
                          <th scope="col">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {list
                          .sort((a, b) =>
                            depth
                              ? b.gap - a.gap
                              : Math.abs(b.change) - Math.abs(a.change),
                          )
                          .map((row) => (
                            <Row
                              removeCoin={removeCoin}
                              key={row.s}
                              row={row}
                              added={nodes.some((x) => x.id === row.s)}
                              busy={busy}
                              addCoin={addCoin}
                            />
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
            {pages > 1 && (
              <div className="row pager">
                <button disabled={!index} onClick={() => go(index - 1)}>
                  ‹ Trước
                </button>
                {index + 1}/{pages}
                <button
                  disabled={index + 1 >= pages}
                  onClick={() => go(index + 1)}
                >
                  Sau ›
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export { Panel };
