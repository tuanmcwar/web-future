import { columns, total, positionTime, holdingTime } from "./columns.js";
import { remaining, signedCost } from "./costs.js";
import { PositionDialog } from "./Protection.jsx";
import React, { useRef, useState, useEffect } from "react";
import { Tabs } from "../../client/components/Tabs.jsx";
import { money, price } from "./model.js";
export const profit = (p, quote) =>
  quote ? (quote - p.entry) * p.qty * (p.side === "LONG" ? 1 : -1) : null;
function CancelDialog({ p, mode, close, accept, busy }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} className="position-box" onCancel={close}>
      <h2>Hủy lệnh chờ · {mode}</h2>
      <div className="trade-between">
        <strong>
          {p.symbol} · <span className={p.side}>{p.side}</span>
        </strong>
        <b>Limit {p.tif}</b>
      </div>
      {[
        ["Giá Limit", price(p.entry)],
        ["Đã khớp", price(p.filledQty)],
        ["Còn chờ", price(p.qty)],
      ].map(([k, v]) => (
        <div key={k} className="trade-between">
          <span>{k}</span>
          <b>{v}</b>
        </div>
      ))}
      <span>Chỉ hủy phần chưa khớp. Phần đã khớp vẫn giữ nguyên.</span>
      <div className="trade-between">
        <button onClick={close}>Quay lại</button>
        <button
          className="SHORT"
          disabled={busy || !p.canCancel}
          onClick={accept}
        >
          Xác nhận hủy
        </button>
      </div>
    </dialog>
  );
}
export function Ledger({ ledger, tab, change, select, serverNow }) {
  const { rows, act, quotes } = ledger;
  const busy = ledger.busy || !ledger.ready;
  const cols = columns(tab);
  const updated = tab >= 2 ? ledger.historyAt : ledger.snapshotAt;
  const shown =
    tab === 3
      ? ledger.orderHistory || []
      : rows.filter((p) => tab === 3 || p.status === tab);
  const [dialog, open] = useState(null);
  useEffect(() => {
    if (!ledger.ready) open(null);
  }, [ledger.ready]);
  const current =
    ledger.ready &&
    dialog &&
    rows.find(
      (r) =>
        r.id === dialog.position.id &&
        r.status === (dialog.cancelOrder ? 1 : 0) &&
        r.version === dialog.position.version,
    );
  const currentMark = current && quotes[current.symbol]?.last;
  return (
    <section className="trade-card trade-ledger">
      <Tabs
        label={"Sổ " + ledger.mode}
        items={["Vị thế", "Lệnh chờ", "Lịch sử vị thế", "Lịch sử lệnh"]}
        width={132}
        value={tab}
        change={change}
      />
      <div style={{ overflowX: "auto" }}>
        <table className={tab === 2 ? "closed-positions" : ""}>
          {(!ledger.ready || (tab >= 2 && !ledger.historyReady && updated)) && (
            <caption className="trade-stale">
              {ledger.ready && ledger.historyFailed
                ? "Thiếu một phần dữ liệu · "
                : "Dữ liệu lần đồng bộ trước · "}
              {updated
                ? new Date(updated).toLocaleTimeString("vi-VN", {
                    timeZone: "Asia/Ho_Chi_Minh",
                  }) + " VN"
                : ""}
            </caption>
          )}
          <thead>
            <tr>
              {cols.map(({ i, title }) => (
                <th key={i}>{tab === 3 && i === 2 ? "Giá khớp" : title}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const waiting = ["tp", "sl"]
                .filter((k) => p[k + "TriggeredAt"] != null)
                .join("/")
                .toUpperCase();
              const live = p.status < 2,
                q = quotes[p.symbol],
                rate = live ? q?.rate : p.rateSnapshot;
              const settling =
                p.fundingDue != null &&
                p.fundingDue <= (p.closedAt ?? serverNow());
              const mark = quotes[p.symbol]?.mark,
                pnl = p.pnl ?? (p.status === 0 ? profit(p, mark) : null);
              const net = total(p);
              const duration = tab === 2 && holdingTime(p.filledAt, p.closedAt);
              const cells = [
                <td>
                  <button onClick={() => select(p.symbol)}>{p.symbol}</button>
                </td>,
                <td
                  className={
                    p.fill ? (p.side === "BUY" ? "LONG" : "SHORT") : p.side
                  }
                >
                  {p.side}
                </td>,

                <td>{price(p.entry)}</td>,
                <td>
                  {money(p.margin)}
                  <br />
                  {p.leverage ? p.marginMode + " ×" + p.leverage : ""}
                </td>,
                <td>{price(p.qty)}</td>,
                <td>
                  {p.legs ? (
                    <ProtectionLevels p={p} />
                  ) : (
                    <>
                      <span className="LONG">
                        {price(p.tp)} {p.tp ? p.tpType : ""}
                      </span>
                      <br />
                      <span className="SHORT">
                        {price(p.sl)} {p.sl ? p.slType : ""}
                      </span>
                    </>
                  )}
                </td>,
                <td>{price(p.exit)}</td>,
                <td>{price(p.status === 0 ? mark : null)}</td>,
                <td className={pnl > 0 ? "LONG" : pnl < 0 ? "SHORT" : ""}>
                  {money(pnl)}
                </td>,
                <td>
                  <span className={rate > 0 ? "LONG" : rate < 0 ? "SHORT" : ""}>
                    {Number.isFinite(rate)
                      ? (rate * 100).toFixed(6) + "%"
                      : "—"}
                  </span>
                  {live && q?.nextFundingTime
                    ? " || ⏳ " + remaining(q.nextFundingTime, serverNow())
                    : null}
                </td>,
                <td>
                  <span
                    className={
                      p.funding > 0 ? "LONG" : p.funding < 0 ? "SHORT" : ""
                    }
                  >
                    {settling ? "Đang đối soát" : signedCost(p.funding)}
                  </span>{" "}
                  /{" "}
                  <span className={p.fees ? "SHORT" : ""}>
                    {signedCost(p.fees == null ? null : -p.fees)}
                  </span>
                </td>,
                <td className={net > 0 ? "LONG" : net < 0 ? "SHORT" : ""}>
                  {settling ? "Đang đối soát" : money(net)}
                </td>,
                <td>
                  {
                    [
                      waiting ? waiting + " Limit chờ khớp" : "Đang mở",
                      (p.filledQty > 0 ? "Khớp một phần" : "Chờ khớp") +
                        (p.tif === "GTC" ? " · GTC" : ""),
                      p.stale
                        ? "Dữ liệu cũ"
                        : p.label
                          ? p.label
                          : p.reason === "manual"
                            ? "Đã đóng"
                            : p.reason?.toUpperCase(),
                      "Đã hủy",
                    ][p.status]
                  }
                </td>,
                <td>
                  {tab === 0 ? (
                    <>
                      <button
                        disabled={busy || p.external}
                        title={
                          p.external
                            ? "Có lệnh ngoài web. Chỉnh trên Binance."
                            : undefined
                        }
                        onClick={() =>
                          open({ position: { ...p, mode: ledger.mode } })
                        }
                      >
                        Sửa TP/SL
                      </button>{" "}
                      <button
                        disabled={!mark || busy}
                        title={"Đóng " + ledger.mode + " bằng Market"}
                        onClick={() =>
                          open({
                            position: { ...p, mode: ledger.mode },
                            closing: true,
                          })
                        }
                      >
                        Đóng
                      </button>
                    </>
                  ) : tab === 1 ? (
                    <>
                      <button
                        disabled={busy || !p.canCancel}
                        onClick={() => open({ cancelOrder: true, position: p })}
                      >
                        Hủy
                      </button>
                    </>
                  ) : (
                    "—"
                  )}
                </td>,
                <td className="position-time">
                  {tab === 2 && positionTime(p.filledAt)}
                </td>,
                <td className="position-time">
                  {tab === 2 && positionTime(p.closedAt)}
                  {duration && (
                    <>
                      {" "}
                      <strong>({duration})</strong>
                    </>
                  )}
                </td>,
              ];
              return (
                <tr key={p.id}>
                  {cols.map(({ i }) =>
                    React.cloneElement(cells[i], { key: i }),
                  )}
                </tr>
              );
            })}
            {!shown.length && (
              <tr>
                <td colSpan={cols.length}>
                  {tab >= 2 && !ledger.historyReady
                    ? ledger.historyFailed
                      ? "—"
                      : "Đang tải…"
                    : "Chưa có dữ liệu " + ledger.mode}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {current && dialog.cancelOrder && (
        <CancelDialog
          mode={ledger.mode}
          p={current}
          busy={busy}
          close={() => open(null)}
          accept={() => {
            open(null);
            act("cancel", { id: current.id, version: current.version });
          }}
        />
      )}
      {current && !dialog.cancelOrder && (
        <PositionDialog
          {...dialog}
          mark={currentMark}
          pnl={profit(current, currentMark)}
          cancel={() => open(null)}
          save={(x) => {
            act(dialog.closing ? "close" : "edit", {
              id: current.id,
              version: current.version,
              ...x,
            });
            open(null);
          }}
        />
      )}
    </section>
  );
}

function ProtectionLevels({ p }) {
  return (
    <>
      {["tp", "sl"].map((k) => {
        const list = p.legs[k];
        const levels = list.map((a, i) => (
          <div key={i}>
            {price(a.price)} {a.type} · {price(a.qty)}
            {a.external ? " · Binance" : ""}
          </div>
        ));
        return (
          <div key={k} className={k === "tp" ? "LONG" : "SHORT"}>
            {list.length > 1 ? (
              <details>
                <summary>
                  {k.toUpperCase()} · {list.length} mức
                </summary>
                {levels}
              </details>
            ) : (
              levels[0] || "—"
            )}
          </div>
        );
      })}
      {p.protectionWarning && (
        <b className="trade-stale">{p.protectionWarning}</b>
      )}
    </>
  );
}
