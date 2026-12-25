import React, { useState } from "react";
import { statusFor } from "../../shared/exchange-errors.js";
import { usd, pct, tone, logo } from "./display.jsx";
function RowStatus({ row, h }) {
  const status = statusFor(row, h);
  const [expanded, toggle] = useState(false);
  if (!status) return null;
  return (
    <div className="exchange-status">
      <button
        type="button"
        aria-expanded={expanded}
        title={status.detail}
        onClick={() => toggle(!expanded)}
      >
        {status.label}
      </button>
      {expanded && <div>{status.detail}</div>}
    </div>
  );
}
export function Markets({ coin, rows, h, hover, set }) {
  const [filter, search] = useState(""),
    [hidden, hide] = useState([]);
  const cols = ["Cặp", "Giá", "Giá 24h", "Funding"];
  const cell = (i, content) =>
    !hidden.includes(i) && <td key={i}>{content}</td>;
  return (
    <section>
      <div className="vheading">
        <h3>{coin} Futures Markets</h3>
        <details>
          <summary>Cột hiển thị</summary>
          <div>
            {cols.map((c, i) => (
              <label key={i}>
                <input
                  type="checkbox"
                  checked={!hidden.includes(i)}
                  onChange={() =>
                    hide(
                      hidden.includes(i)
                        ? hidden.filter((v) => v !== i)
                        : [...hidden, i],
                    )
                  }
                />{" "}
                {c}
              </label>
            ))}
          </div>
        </details>
      </div>
      <input
        value={filter}
        onChange={(e) => search(e.target.value)}
        placeholder="Tìm sàn…"
        aria-label="Tìm sàn"
      />
      <div className="vscroll">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Sàn</th>
              <th>Volume {h}h ↓</th>
              <th>Tỷ trọng</th>
              {cols.map((c, i) => !hidden.includes(i) && <th key={c}>{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(
              (r, i) =>
                r.name.toLowerCase().includes(filter.trim().toLowerCase()) && (
                  <tr
                    key={r.id}
                    className={hover === r.id ? "vsel" : ""}
                    onMouseEnter={() => set(r.id)}
                    onMouseLeave={() => set(null)}
                  >
                    <td>{r.value == null ? "—" : i + 1}</td>
                    <td>
                      {logo(r)} {r.name}
                      <RowStatus row={r} h={h} />
                    </td>
                    <td>
                      <b>{usd(r.value)}</b>
                    </td>
                    <td>{r.share === "—" ? "—" : r.share + "%"}</td>
                    {cell(0, r.pair)}
                    {cell(1, r.price ?? "—")}
                    {cell(
                      2,
                      <span className={tone(r.change)}>{pct(r.change)}</span>,
                    )}
                    {cell(
                      3,
                      <span className={tone(r.rate)}>
                        {r.rate == null ? "—" : pct(r.rate * 100, 4)}
                        {r.hours > 0 ? " /" + r.hours + "h" : ""}
                      </span>,
                    )}
                  </tr>
                ),
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
