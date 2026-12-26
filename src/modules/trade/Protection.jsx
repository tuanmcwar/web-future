import React, { useState, useRef, useId, useEffect } from "react";
import { target, money, price } from "./model.js";

export function Protection({ value, update, position }) {
  const name = useId();
  const [direct, set] = useState({});
  function patch(key, x, byPrice) {
    if (!position) return update({ ...value, [key]: x === "" ? "" : +x });
    const t = target(position.entry, position.side, key, x, byPrice);
    set({ ...direct, [key]: byPrice });
    update({
      ...value,
      [key]: byPrice ? x : t.price,
      [key + "Pct"]: byPrice ? t.pct : x,
    });
  }
  return (
    <>
      {["tp", "sl"].map((key) => {
        const label = key === "tp" ? "Take Profit" : "Stop Loss";
        const pct = position ? value[key + "Pct"] : value[key];
        return (
          <div key={key} className="protect-group">
            <div
              className="protect-mode"
              role="radiogroup"
              aria-label={"Loại lệnh " + label}
            >
              <span>{label}</span>
              {["Limit", "Market"].map((type) => (
                <label key={type}>
                  <input
                    type="radio"
                    name={name + key}
                    checked={value[key + "Type"] === type}
                    onChange={() => update({ ...value, [key + "Type"]: type })}
                  />
                  {type}
                </label>
              ))}
            </div>
            <div className="trade-field">
              <span className={key === "tp" ? "LONG" : "SHORT"}>
                {key.toUpperCase()} %
              </span>
              {[5, 10, 15].map((x) => (
                <button
                  key={x}
                  aria-pressed={Math.abs(+pct - x) < 1e-9}
                  onClick={() => patch(key, x, false)}
                >
                  {x}%
                </button>
              ))}
              <label>
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  aria-label={label}
                  value={
                    position && typeof pct === "number" ? +pct.toFixed(4) : pct
                  }
                  onChange={(e) => patch(key, e.target.value, false)}
                />
                %
              </label>
            </div>
            {position && (
              <label className="direct-price">
                Giá {key.toUpperCase()}
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  aria-label={"Giá " + label}
                  value={
                    direct[key] || value[key] === ""
                      ? value[key]
                      : +Number(value[key]).toPrecision(14)
                  }
                  onChange={(e) => patch(key, e.target.value, true)}
                />{" "}
                USDT
              </label>
            )}
          </div>
        );
      })}
    </>
  );
}

export function PositionDialog({
  position: p,
  closing,
  mark,
  pnl,
  save,
  cancel,
}) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  const [draft, set] = useState(p);
  const valid = ["tp", "sl"].every(
    (k) =>
      target(p.entry, p.side, k, draft[k], true).valid &&
      +draft[k + "Pct"] > 0 &&
      +draft[k + "Pct"] < 100,
  );
  const error = closing
    ? !mark
      ? "Chưa có giá mới. Chọn lại cặp để cập nhật."
      : ""
    : valid
      ? ""
      : (p.side === "LONG"
          ? "LONG cần TP cao hơn và SL thấp hơn Entry."
          : "SHORT cần TP thấp hơn và SL cao hơn Entry.") +
        " Mức thay đổi phải lớn hơn 0% và dưới 100%.";
  return (
    <dialog
      className="position-box delete-coin"
      ref={ref}
      onCancel={cancel}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            cancel();
        }
      }}
    >
      <div className="delete-head">
        {closing && (
          <svg viewBox="0 0 24 24">
            <path d="M12 3 2 21h20L12 3Zm0 6v5m0 3v.1" />
          </svg>
        )}
        <h2>{closing ? "Đóng vị thế?" : "Sửa TP/SL"}</h2>
        <button className="close" aria-label="Đóng hộp" onClick={cancel}>
          ×
        </button>
      </div>
      <div className="trade-between">
        <b>
          {p.symbol}　
          <span className={p.side}>
            {p.side} {p.marginMode} ×{p.leverage}
          </span>
        </b>
        <small className="demo-badge" data-mode={p.mode}>
          {p.mode === "REAL" ? "REAL · TIỀN THẬT" : "DEMO"}
        </small>
      </div>
      <div className="trade-between">
        Entry <b>{price(p.entry)} USDT</b>
      </div>
      {closing ? (
        <>
          <div className="trade-between">
            Số lượng{" "}
            <b>
              {price(p.qty)} {p.symbol.slice(0, -4)}
            </b>
          </div>
          <div className="trade-between">
            Mark tham khảo · Đóng Market <b>{price(mark)} USDT</b>
          </div>
          <div className="trade-between">
            PnL dự kiến{" "}
            <strong className={pnl < 0 ? "SHORT" : "LONG"}>
              {money(pnl)} USDT
            </strong>
          </div>
          <small>
            Gửi lệnh Market giảm toàn bộ vị thế trên Binance {p.mode}.
          </small>
        </>
      ) : (
        <Protection value={draft} update={set} position={p} />
      )}
      {error && (
        <div className="SHORT" role="alert">
          {error}
        </div>
      )}
      <div className="delete-buttons">
        <button onClick={cancel}>Hủy</button>
        <button
          disabled={!!error}
          className={closing ? "confirm-delete" : "save-alert"}
          onClick={() =>
            save(
              closing
                ? { status: 2, exit: mark, pnl }
                : {
                    tp: +draft.tp,
                    sl: +draft.sl,
                    tpPct: +draft.tpPct,
                    slPct: +draft.slPct,
                    tpType: draft.tpType,
                    slType: draft.slType,
                  },
            )
          }
        >
          {closing ? "Đóng vị thế" : "Lưu TP/SL"}
        </button>
      </div>
    </dialog>
  );
}
