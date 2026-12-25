import Drawer from "../../client/components/drawer.jsx";
import Copy from "../../client/components/copy.jsx";
import React, { useState, useEffect } from "react";
import { Ratio } from "../analytics/Ratio.jsx";
import { json } from "./criteria.js";

function Past({ s, close, frame }) {
  const [d, set] = useState(null),
    [page, move] = useState(0);
  useEffect(() => {
    let active = true;
    json("/analytics?kind=ratio&saved=1&s=" + encodeURIComponent(s))
      .then((r) => active && set(r))
      .catch((e) => active && set({ error: e.message }));
    return () => (active = false);
  }, [s]);
  return (
    <Drawer panel="search" className="past">
      <header className="row">
        <h2>
          {s}
          <Copy s={s} />
          　· {frame}
        </h2>
        <button className="close" aria-label="Đóng lịch sử" onClick={close}>
          ×
        </button>
      </header>
      <main className="analysis">
        {!d ? (
          "Đang tải lịch sử Long/Short…"
        ) : d.error ? (
          <div className="warn">{d.error}</div>
        ) : (
          <>
            <Ratio data={d} page={page} />
            <div className="row pager">
              <button disabled={!page} onClick={() => move(page - 1)}>
                ‹ Trước
              </button>
              {page + 1} / {Math.ceil(d.rows.length / 10)}
              <button
                disabled={(page + 1) * 10 >= d.rows.length}
                onClick={() => move(page + 1)}
              >
                Sau ›
              </button>
            </div>
          </>
        )}
      </main>
    </Drawer>
  );
}

export { Past };
