import React, { useState, useEffect } from "react";
import { Chart } from "./Chart.jsx";
import {
  PriceChart,
  SignalOptions,
  bookFilters,
  useSignals,
} from "../alerts/PriceChart.jsx";
import { initialFilters } from "../alerts/markers.js";
import { date, read } from "./display.js";

export function BookChart({ s, tab }) {
  const [hit, set] = useState(),
    [err, error] = useState("");
  useEffect(() => {
    let active = true;
    read("/book-context?" + new URLSearchParams({ s }))
      .then((v) => {
        if (active) set(v);
      })
      .catch((e) => {
        if (active) error(e.message);
      });
    return () => {
      active = false;
    };
  }, [s]);
  if (!hit) return <p>{err || "Đang tải…"}</p>;
  return (
    <>
      {!!hit.t && (
        <small className="basis-caption">Tín hiệu · {date(hit.t)} VN</small>
      )}
      {tab === "chart" ? <PriceChart hit={hit} /> : <LinkedBasis hit={hit} />}
    </>
  );
}

export function LinkedBasis({ hit }) {
  const [live, mode] = useState(true),
    [view, setView] = useState({ count: 50, offset: 0 });
  const { groups, filters, choose, failed, retry } = useSignals(
    hit,
    live,
    hit.book ? bookFilters(hit) : initialFilters(hit.kind),
  );
  return (
    <>
      <div className="row basis-tools price-tools">
        {!!hit.t && (
          <div>
            {["Hiện tại", "Lúc cảnh báo"].map((label, i) => (
              <button
                key={label}
                aria-pressed={live === !i}
                onClick={() => {
                  mode(!i);
                  setView((v) => ({ ...v, offset: 0 }));
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {hit.plain && <strong>Basis · 15m</strong>}
        {live && !hit.plain && (
          <SignalOptions filters={filters} choose={choose} />
        )}
        <div>
          {[20, 30, 50, 100].map((n) => (
            <button
              key={n}
              aria-pressed={view.count === n}
              onClick={() => setView({ count: n, offset: 0 })}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      {live && failed && (
        <button onClick={() => retry((n) => n + 1)}>
          Tải lại mốc cảnh báo
        </button>
      )}
      <Chart
        key={String(live)}
        hit={hit}
        live={live}
        view={view}
        setView={setView}
        linked
        groups={groups}
      />
    </>
  );
}
