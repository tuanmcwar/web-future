import { useTrading } from "./useTrading.js";
import React, { useState, useRef, useEffect } from "react";
import { useOption } from "../../client/AccountOptions.jsx";
import { CoinPicker } from "../orderbook/CoinPicker.jsx";
import { Protection } from "./Protection.jsx";
import { defaults, price, money, plan, time } from "./model.js";
import { Chart, useQuote } from "./Chart.jsx";
import { Ledger } from "./Ledger.jsx";

function Preview({ real, p, cancel, accept }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={cancel}>
      <h2>
        {p.symbol} · <span className={p.side}>{p.side}</span>
      </h2>
      <p>
        {real ? "REAL · Tiền thật" : "DEMO"} ·{" "}
        {p.multi ? "Multi-Assets" : "Single Asset"} · {p.type} · {p.marginMode}{" "}
        ×{p.leverage}
      </p>
      {[
        ["Entry", price(p.entry)],
        ["Ký quỹ", money(p.margin) + " USDT"],
        ["Số lượng", price(p.qty)],
        ["TP / SL", p.tpType + " / " + p.slType],
        ["Take Profit", price(p.tp)],
        ["Stop Loss", price(p.sl)],
      ].map(([k, v]) => (
        <p className="trade-between" key={k}>
          {k}
          <b>{v}</b>
        </p>
      ))}
      {real ? (
        <p className="SHORT">
          {p.type === "Limit"
            ? "Limit FOK phải khớp toàn bộ ngay hoặc hủy."
            : "Market có thể trượt giá."}{" "}
          Số lượng làm tròn xuống theo sàn. SL và TP gửi riêng sau khi khớp, có
          thể thất bại. Kiểm tra trực tiếp Binance.
        </p>
      ) : (
        <p>Binance Demo · Tiền ảo · Limit FOK hoặc Market.</p>
      )}
      <div className="trade-between">
        <button onClick={cancel}>Quay lại</button>
        <button className="save-alert" onClick={accept}>
          {real ? "Gửi lệnh TIỀN THẬT" : "Gửi lệnh DEMO"}
        </button>
      </div>
    </dialog>
  );
}
export function Trade(props) {
  const ledger = useTrading();
  if (!ledger.mode)
    return (
      <div className="trade-page">
        <section className="trade-card trade-summary">
          <h2>Trade</h2>
          <span role="status">{ledger.error || "Đang tải tài khoản…"}</span>
          <button onClick={props.openSettings}>⚙　Cài đặt Trading</button>
        </section>
      </div>
    );
  return (
    <Desk
      key={ledger.revision + ":" + ledger.summary.multi}
      {...props}
      real={ledger.mode === "REAL"}
      ledger={ledger}
    />
  );
}
function Desk({ nodes, openSettings, serverNow, real, ledger }) {
  const button = useRef(),
    info = useRef(),
    [armed, arm] = useState(false);

  const [saved] = useOption("tradeDefaults", defaults);
  const { multi, unit, availableUSDT, estimated } = ledger.summary;
  const config = {
    ...defaults,
    ...saved,
    ...(multi ? { marginMode: "CROSS" } : {}),
    ...(real || (multi && saved?.marginMode === "ISOLATED")
      ? { confirm: true }
      : {}),
  };
  const [form, set] = useState(config),
    [side, direction] = useState("SHORT"),
    [mode, choose] = useState(0),
    [manual, input] = useState("");
  const [symbol, coin] = useState("BTCUSDT"),
    [selection, reload] = useState(serverNow),
    [frame, interval] = useState("15m"),
    [tab, change] = useState(0),
    [preview, show] = useState(null),
    [full, expand] = useState(false);
  const { bars, error, anchor, close, last } = useQuote(
    symbol,
    frame,
    selection,
    ledger.mode,
  );
  const lastPrice = Date.now() - last < 30000 ? bars?.at(-1)?.close : null;
  const { rows, quotes, act, busy, ready } = ledger;
  const active = rows.filter((p) => p.status < 2);
  const { margin, balance, available, pnl } = ledger.summary;
  function select(s) {
    coin(s);

    reload(serverNow());
    choose(0);
    input("");
  }
  const order = plan(side, [close, +manual, lastPrice][mode], form);
  const issue = busy
    ? "Đang xử lý…"
    : !ready
      ? "Chờ sổ lệnh"
      : !lastPrice
        ? "Chờ giá Binance"
        : !order
          ? "Kiểm tra Entry và thông số"
          : form.margin > config.maxMargin
            ? "Vượt giới hạn ký quỹ"
            : !Number.isFinite(availableUSDT)
              ? "Chưa có hạn mức USDT"
              : form.margin > availableUSDT
                ? "Không đủ số dư"
                : active.length + ledger.otherCount >= config.maxTrades
                  ? "Đạt giới hạn vị thế và lệnh chờ"
                  : "";
  async function place(p) {
    show(null);
    if (
      !p ||
      p.previewNonce !== ledger.nonce ||
      issue ||
      Date.now() - last > 30000 ||
      (p.type === "Market" && p.entry !== lastPrice)
    )
      return alert("Giá hoặc trạng thái đã thay đổi. Vui lòng xem lại lệnh.");
    const row = await act("place", p);
    if (row) change(row.status);
  }
  function submit() {
    const p = {
      ...order,
      multi,
      id: Array.from(crypto.getRandomValues(new Uint32Array(4)))
        .map((n) => n.toString(16).padStart(8, "0"))
        .join(""),
      symbol,
      type: mode === 2 ? "Market" : "Limit",
    };
    if (config.confirm) show({ ...p, previewNonce: ledger.nonce });
    else place({ ...p, previewNonce: ledger.nonce });
  }
  function field(k, label, presets, unit) {
    const patch = (x) => set({ ...form, [k]: x });
    return (
      <div className="trade-field">
        <span>{label}</span>
        {presets.map((x) => (
          <button key={x} aria-pressed={form[k] === x} onClick={() => patch(x)}>
            {x}
            {unit === "USDT" ? "" : unit}
          </button>
        ))}
        <label>
          <input
            aria-label={label}
            type="number"
            step="any"
            value={form[k]}
            onChange={(e) =>
              patch(e.target.value === "" ? "" : +e.target.value)
            }
          />
          {unit}
        </label>
      </div>
    );
  }
  useEffect(() => {
    function esc(e) {
      if (e.key === "Escape") expand(false);
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  return (
    <div className="trade-page">
      <section className="trade-card trade-summary">
        <h2>
          Trade{" "}
          <small className="demo-badge" data-mode={ledger.mode}>
            {ledger.mode}
          </small>
          <span className="asset-mode">
            {multi ? "Multi-Assets" : "Single Asset"}
          </span>
        </h2>
        {[
          [multi ? "Tổng số dư" : "Số dư USDT", balance],
          ["Khả dụng", available],
          ["Ký quỹ đã giữ", margin],
          ["PnL mở · Mark", pnl],
        ].map(([k, v]) => (
          <div key={k}>
            {k}
            <strong>
              {money(v)} <small>{unit}</small>
            </strong>
          </div>
        ))}
        <button onClick={openSettings}>⚙　Cài đặt Trading</button>
      </section>
      {ledger.otherCount > 0 && (
        <p>
          Tổng tài khoản gồm cả {ledger.otherCount} vị thế hoặc lệnh ngoài USDT.
          Bảng bên dưới chỉ hiển thị hợp đồng USDT.
        </p>
      )}
      {real && (
        <p className="SHORT" role="alert">
          REAL · TIỀN THẬT ·{" "}
          {ledger.error ||
            (ready
              ? "Limit FOK hoặc Market. SL/TP gửi sau khi khớp."
              : "Đang kiểm tra tài khoản…")}
        </p>
      )}
      <div className="trade-grid">
        <section
          className={"trade-card trade-chart" + (full ? " enlarged" : "")}
        >
          <div className="trade-buttons">
            <CoinPicker
              symbol={symbol}
              nodes={nodes}
              onChoose={select}
              allowNew
            />
            <span key={frame + selection} className="trade-ohlc" ref={info} />
            <div>
              {["1m", "5m", "15m", "1h"].map((f) => (
                <button
                  key={f}
                  aria-pressed={frame === f}
                  onClick={() => interval(f)}
                >
                  {f}
                </button>
              ))}
            </div>
            <button disabled={!bars} ref={button} aria-pressed={armed}>
              Đo %
            </button>
            <button title="Phóng to / thu nhỏ" onClick={() => expand(!full)}>
              {full ? "×" : "⛶"}
            </button>
          </div>
          {bars ? (
            <Chart
              key={frame + selection}
              bars={bars}
              order={order}
              {...{ info, button, arm }}
            />
          ) : (
            <div className="trade-loading">
              {error || "Đang tải nến Binance…"}
              {error && <button onClick={() => select(symbol)}>Thử lại</button>}
            </div>
          )}
        </section>
        <section className="trade-card ticket">
          <div className="trade-between">
            <h2>{"Đặt lệnh " + ledger.mode}</h2>
            <b>
              {form.marginMode}　×{form.leverage}
            </b>
          </div>
          {multi && (
            <div className="multi-info">
              Multi-Assets · Chỉ CROSS
              <span>
                Khả dụng {estimated ? "≈ " : ""}
                {money(availableUSDT)} USDT
              </span>
            </div>
          )}
          <div className="trade-side">
            {["LONG", "SHORT"].map((s) => (
              <button
                key={s}
                className={s}
                aria-pressed={side === s}
                onClick={() => direction(s)}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="trade-between">
            <b>Entry</b>
            <span>{anchor ? "M15 đóng lúc " + time(anchor) + " VN" : "—"}</span>
          </div>
          <div className="trade-entry">
            <button aria-pressed={mode === 0} onClick={() => choose(0)}>
              Đóng M15<strong>{price(close)}</strong>
            </button>
            <label data-active={mode === 1}>
              Nhập giá
              <input
                aria-label="Nhập giá Entry"
                type="number"
                step="any"
                placeholder="0.00"
                value={manual}
                onFocus={() => choose(1)}
                onChange={(e) => {
                  choose(1);
                  input(e.target.value);
                }}
              />
            </label>
            <button aria-pressed={mode === 2} onClick={() => choose(2)}>
              Market<strong>{price(lastPrice)}</strong>
            </button>
          </div>
          {field("margin", "Ký quỹ", [10, 20, 50], "USDT")}
          {field("leverage", "Đòn bẩy", [10, 20, 50], "×")}
          <Protection value={form} update={set} />
          <div className="trade-between">
            <span>Giá trị lệnh</span>
            <b>{money(order?.notional)} USDT</b>
          </div>
          <div className="trade-between">
            Số lượng{" "}
            <b>
              {price(order?.qty)} {symbol.slice(0, -4)}
            </b>
          </div>
          <button
            className={"trade-submit " + side}
            disabled={!!issue}
            onClick={submit}
          >
            {issue || (config.confirm ? "Xem trước lệnh " : "Gửi DEMO ") + side}
          </button>
        </section>
      </div>
      {!real && ledger.error && (
        <p role="alert" className="SHORT">
          {ledger.error}
        </p>
      )}
      {active.some((p) => !quotes[p.symbol]) && (
        <p>Đang chờ cập nhật giá Binance cho một số lệnh.</p>
      )}
      {ready && (
        <p>
          Lịch sử lệnh theo lượt khớp. Đối soát tối đa 6 ngày, 12 cặp.{" "}
          {ledger.historyReady
            ? "Dấu — khi thiếu dữ liệu."
            : "Lịch sử chưa sẵn sàng."}{" "}
          Kiểm tra lệnh điều kiện còn lại trên Binance sau khi thoát.
        </p>
      )}
      <Ledger {...{ ledger, tab, change, select, serverNow }} />
      {preview && (
        <Preview
          real={real}
          p={preview}
          accept={() => place(preview)}
          cancel={() => show(null)}
        />
      )}
    </div>
  );
}
