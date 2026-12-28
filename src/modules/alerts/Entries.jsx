import Copy from "../../client/components/copy.jsx";
import React from "react";
import { signed, volume } from "./format.js";

function Taker({ x, buy }) {
  return (
    <span
      className={buy ? "green" : "red"}
      style={{ fontWeight: x > 52 + 1e-9 ? 700 : 400 }}
    >
      {x == null ? "—" : x.toFixed(1) + "%"}
    </span>
  );
}
export function Actions({
  s,
  pause,
  paused,
  added,
  busy,
  removeCoin,
  addCoin,
}) {
  const del = "Xóa " + s + " khỏi Order Book",
    add = "Thêm " + s + " vào Order Book";
  return (
    <div className="hit-actions">
      {pause && (
        <button
          type="button"
          className="coin-add"
          aria-pressed={paused}
          title={(paused ? "Bật lại" : "Tạm dừng") + " thông báo " + s}
          aria-label={(paused ? "Bật lại" : "Tạm dừng") + " thông báo " + s}
          disabled={busy || (!added && !paused)}
          onClick={() => pause(s)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d={paused ? "M6 4L19 12L6 20Z" : "M5 4h4v16H5zM15 4h4v16H15z"}
            />
          </svg>
        </button>
      )}
      <button
        type="button"
        className="drop"
        title={del}
        aria-label={del}
        disabled={!added || busy}
        onClick={() => removeCoin(s)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
        </svg>
      </button>
      <button
        type="button"
        className="coin-add"
        title={add}
        aria-label={add}
        disabled={added || busy}
        onClick={() => addCoin(s)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 4v16M4 12h16" />
        </svg>
      </button>
    </div>
  );
}
function DepthEntry({ row, show, ...props }) {
  const { s, buy, sell, side, imb, limited } = row;
  return (
    <tr className="hit">
      <td>
        {row.depth ? (
          <button
            className="price-name"
            onClick={() => show({ ...row, kind: "ob" })}
          >
            {s}
          </button>
        ) : (
          <strong>{s}</strong>
        )}
        <Copy s={s} />
        {row.depth && <small> · ±{row.depth}%</small>}
        {limited > 0 && (
          <small
            className="depth-limited"
            title={
              row.snapshot
                ? "Thiếu phạm vi ±" + (row.depth || 5) + "%"
                : limited + " mẫu thiếu phạm vi ±" + (row.depth || 5) + "%"
            }
          >
            Thiếu ±{row.depth || 5}%
          </small>
        )}
      </td>
      <td className="green" title={buy.toLocaleString("en-US") + " USDT"}>
        {volume.format(buy)}
      </td>
      <td className="red" title={sell.toLocaleString("en-US") + " USDT"}>
        {volume.format(sell)}
      </td>
      <td>
        <b className={side === "buy" ? "green" : "red"}>
          {row.before == null
            ? "Cảnh báo cũ"
            : "Đảo chiều " + side.toUpperCase() + " đang nhiều"}
        </b>
      </td>
      <td>
        {row.before != null && <span>{signed(row.before)} → </span>}
        <b className={imb > 0 ? "green" : "red"}>{signed(imb)}</b>
      </td>
      <td>
        <Actions s={s} {...props} />
      </td>
    </tr>
  );
}
function Entry({ row, show, ...props }) {
  const { s, vol, change, buy, sell, dv } = row;
  return (
    <tr className="hit">
      <td>
        <button
          className="price-name"
          onClick={() => show({ ...row, kind: "price" })}
        >
          {s}
        </button>
        <Copy s={s} />
      </td>
      <td>
        <b className={change > 0 ? "green" : "red"}>
          <i aria-hidden="true" />
          {signed(change)}
        </b>
      </td>
      <td
        title={
          vol.toLocaleString("en-US", { maximumFractionDigits: 8 }) + " USDT"
        }
      >
        {volume.format(vol)}
      </td>
      <td>
        <Taker x={buy} buy /> <span className="divider">/</span>{" "}
        <Taker x={sell} />
      </td>
      <td>
        <b className={dv > 0 ? "green" : dv < 0 ? "red" : ""}>
          {signed(dv, 1)}
        </b>
      </td>
      <td>
        <Actions s={s} {...props} />
      </td>
    </tr>
  );
}

export { DepthEntry, Entry };
