import React, { useState, useEffect } from "react";
import { Markets } from "./Markets.jsx";
import { usd, time, sum } from "./display.jsx";
import { Tree } from "./Treemap.jsx";

export default function Volume({ symbol }) {
  const coin = symbol.replace(/USDT$/, "");
  const [h, period] = useState(24);
  return <VolumeData key={coin} coin={coin} h={h} period={period} />;
}
function VolumeData({ coin, h, period }) {
  const [data, show] = useState(null),
    [hover, set] = useState(null),
    [rev, refresh] = useState(0),
    [busy, loading] = useState(true),
    [error, fail] = useState("");
  useEffect(() => {
    const ctrl = new AbortController();
    async function load() {
      loading(true);
      try {
        const res = await fetch("/volume?coin=" + coin, {
          signal: ctrl.signal,
        });
        if (!res.ok) throw Error();
        const body = await res.json();
        if (!ctrl.signal.aborted) {
          show(body);
          fail("");
        }
      } catch {
        if (!ctrl.signal.aborted)
          fail(
            "Không tải được dữ liệu. Hãy kiểm tra kết nối và phiên đăng nhập.",
          );
      } finally {
        if (!ctrl.signal.aborted) loading(false);
      }
    }
    load();
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, 30000);
    return () => {
      clearInterval(id);
      ctrl.abort();
    };
  }, [coin, rev]);
  const rows = (data?.rows || [])
    .map((r) => {
      const [v, p] = r.windows?.[h] || [];
      return {
        ...r,
        value: h === 24 ? (r.vol ?? v) : v,
        delta: v != null && p > 0 ? (v / p - 1) * 100 : null,
      };
    })
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const total = sum(rows),
    valid = rows.filter((r) => r.value != null);
  rows.forEach(
    (r) =>
      (r.share =
        total && r.value != null ? ((100 * r.value) / total).toFixed(2) : "—"),
  );
  return (
    <div className="vwrap">
      <div className="vdesk">
        <div className="vtools">
          <button
            type="button"
            disabled={busy}
            onClick={() => refresh(rev + 1)}
          >
            Làm mới
          </button>
          <span>
            {busy
              ? "Đang cập nhật…"
              : data &&
                "Hiện tại · " +
                  time(data.at) +
                  " VN · " +
                  valid.length +
                  "/7 sàn có dữ liệu"}
          </span>
          <div>
            {[1, 4, 12, 24].map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={n === h}
                onClick={() => period(n)}
              >
                {n}h
              </button>
            ))}
          </div>
        </div>
        {error && <p className="vd">{error}</p>}
        <div className="vgrid">
          <section>
            <div className="vheading">
              <h3>{coin} Futures Volume ( USDT )</h3>
              <b>
                {h}h · {valid.length ? usd(total) : "—"}
              </b>
            </div>
            <div className="vlegend">
              <span className="vu">■ Tăng</span>　
              <span className="vd">■ Giảm</span>　so với {h}h trước
            </div>
            <div className="vmap">
              {total ? (
                <Tree
                  items={valid.filter((r) => r.value > 0)}
                  hover={hover}
                  set={set}
                />
              ) : busy ? (
                "Đang tải…"
              ) : (
                "Chưa có Volume cho khung này"
              )}
            </div>
          </section>
          <Markets coin={coin} rows={rows} h={h} hover={hover} set={set} />
        </div>
      </div>
    </div>
  );
}
