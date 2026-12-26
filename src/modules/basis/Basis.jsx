import { Tabs } from "../../client/components/Tabs.jsx";
import React, { useEffect, useState } from "react";
import { Actions } from "../alerts/Entries.jsx";
import Copy from "../../client/components/copy.jsx";
import { titles, fields, clock, date, read, metrics } from "./display.js";
import { Detail } from "./Detail.jsx";

export default function Basis(props) {
  const [kind, choose] = useState(props.target?.kind || "recovery");
  return (
    <div className="report alerts basis">
      <div className="brand alert-tabs">
        <strong>Basis</strong>
        <Tabs
          label="Basis"
          items={titles}
          width={156}
          value={kind}
          change={choose}
        />
      </div>
      <Panel key={kind} kind={kind} {...props} />
    </div>
  );
}
function Panel({ kind, nodes, HistoryPanel, ...actions }) {
  const [data, set] = useState(),
    [form, edit] = useState(),
    [page, move] = useState(1),
    [err, error] = useState(""),
    [msg, note] = useState(""),
    [hit, show] = useState(),
    [saving, save] = useState(false);
  const pump = kind === "pump";
  useEffect(() => {
    let active = true,
      timer;
    async function refresh() {
      try {
        const d = await read("/basis?kind=" + kind + "&page=" + page);
        if (active) {
          set(d);
          edit((x) => x || d.rule);
          error("");
        }
      } catch (e) {
        if (active) error(e.message);
      }
      if (active) timer = setTimeout(refresh, 3000);
    }
    if (!saving) refresh();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [kind, page, saving]);
  function change(k, v) {
    edit({ ...form, [k]: v });
    note("Chưa lưu");
  }
  async function submit(e) {
    e.preventDefault();
    save(true);
    try {
      const rule = { ...form };
      for (const k in fields[kind]) rule[k] = Number(rule[k]);
      const d = await read("/action", { op: "basisSettings", kind, rule });
      edit(d.rule);
      set(d);
      move(1);
      note("Đã lưu cài đặt");
    } catch (e) {
      note(e.message);
    } finally {
      save(false);
    }
  }
  if (!data) return <div className="report-body">{err || "Đang tải…"}</div>;
  const groups = new Map();
  for (const x of data.rows) {
    if (!groups.has(x.t)) groups.set(x.t, []);
    groups.get(x.t).push(x);
  }
  return (
    <>
      <div className="report-body">
        <form onSubmit={submit}>
          <div className="row basis-heading">
            <h2>
              {titles[kind]} <small>15m</small>
            </h2>
            <div className="alert-live">
              {pump ? (
                <>
                  {[
                    ["up", "Pump dương"],
                    ["down", "Pump âm"],
                  ].map(([k, v]) => (
                    <label key={k}>
                      <input
                        type="checkbox"
                        checked={form[k]}
                        onChange={(e) => change(k, e.target.checked)}
                      />{" "}
                      {v}
                    </label>
                  ))}
                </>
              ) : (
                "Tất cả USDT Perpetual"
              )}
              <span>Tự thêm hoặc gia hạn Order Book 12 giờ</span>
              <span className={msg.startsWith("Đã") ? "green" : "amber"}>
                {msg}
              </span>
            </div>

            <button
              className="switch"
              type="button"
              role="switch"
              aria-checked={form.enabled}
              onClick={() => change("enabled", !form.enabled)}
            >
              {form.enabled ? "Bật" : "Tắt"}
              <span />
            </button>
          </div>
          <div className="alert-config basis-inputs">
            {pump && (
              <label>
                Phạm vi quét<div>Tất cả USDT Perpetual</div>
              </label>
            )}
            {Object.entries(fields[kind]).map(([k, title]) => (
              <label key={k}>
                {title}
                <input
                  type="number"
                  required
                  step={["count", "lookback"].includes(k) ? 1 : "any"}
                  value={form[k]}
                  onChange={(e) => change(k, e.target.value)}
                />
              </label>
            ))}
            <button className="save-alert" disabled={saving}>
              Lưu cài đặt
            </button>
          </div>
        </form>
        <section>
          <div className="row basis-heading">
            <h3>Lịch sử cảnh báo</h3>
            <div className="alert-status">
              {!data.rule.enabled ? (
                "Đang tắt"
              ) : (
                <>
                  WebSocket {data.connected}/{data.total} ·{" "}
                  {data.busy ? "Đang quét" : "Đã kiểm tra"} {data.done}/
                  {data.total} mã{" "}
                  {data.last ? " · " + clock(data.last) + " VN" : ""} · Nến tiếp
                  theo {clock(data.next)} VN
                </>
              )}
            </div>

            <span className="keep">Lưu 7 ngày</span>
          </div>
          {(err || (data.rule.enabled && data.error)) && (
            <div className="warn">{err || data.error}</div>
          )}
          {!groups.size && <p className="empty">Chưa có cảnh báo đã lưu.</p>}
          {[...groups].map(([t, list]) => (
            <div key={t} data-hit={t + "-15m"}>
              <div className="row group-time">
                <b>{date(t)} VN</b>
                <span>{list.length} coin</span>
              </div>
              <div className="alert-grid">
                <table>
                  <thead>
                    <tr>
                      <th>Coin</th>
                      {metrics(list[0]).map(([k]) => (
                        <th key={k}>{k}</th>
                      ))}
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((x) => (
                      <tr className="hit" key={x.s}>
                        <td>
                          <button
                            className="basis-name"
                            onClick={() => show(x)}
                          >
                            {x.s}
                          </button>
                          <Copy s={x.s} />
                          {x.full && (
                            <small className="depth-limited">
                              Đã đủ 50 coin khi báo
                            </small>
                          )}
                        </td>
                        {metrics(x).map(([k, v, c]) => (
                          <td key={k} className={c}>
                            {v}
                          </td>
                        ))}
                        <td>
                          <Actions
                            s={x.s}
                            added={nodes.some((n) => n.id === x.s)}
                            {...actions}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
          {data.pages > 1 && (
            <div className="row pager">
              <button
                disabled={data.index <= 1}
                onClick={() => move(data.index - 1)}
              >
                ‹ Trước
              </button>
              Trang {data.index}/{data.pages}
              <button
                disabled={data.index >= data.pages}
                onClick={() => move(data.index + 1)}
              >
                Sau ›
              </button>
            </div>
          )}
        </section>
      </div>
      {hit && (
        <Detail
          hit={hit}
          close={() => show(null)}
          actions={actions}
          coin={nodes.find((n) => n.id === hit.s)}
          HistoryPanel={HistoryPanel}
        />
      )}
    </>
  );
}
