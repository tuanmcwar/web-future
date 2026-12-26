import { PriceChart } from "../alerts/PriceChart.jsx";
import Volume from "../volume/Volume.jsx";
import BasisData from "./basis-data.jsx";
import Drawer from "../../client/components/drawer.jsx";
import React, { useEffect, useState } from "react";
import Copy from "../../client/components/copy.jsx";
import { titles, date, metrics } from "./display.js";
import { Chart } from "./Chart.jsx";

const tabs = ["Chart", "Data", "Volume"];
function Detail({ hit, close, actions, coin, HistoryPanel }) {
  const price = hit.kind === "price";
  const title = price ? "Chi tiết biến động giá" : "Chi tiết Basis";
  const [tab, selectTab] = useState("Chart");
  const [live, mode] = useState(false),
    [view, setView] = useState({ count: 30, offset: 0 });
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]"))
        close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [close]);
  return (
    <>
      <Drawer
        panel={price ? "price" : "basis"}
        onBackdrop={close}
        className="past basis-detail"
        role="dialog"
        aria-label={title}
      >
        <header className="row">
          <div role="tablist" aria-label={title} className="basis-subtabs">
            {tabs.map((name) => (
              <button
                key={name}
                role="tab"
                id={"basis-tab-" + name}
                aria-controls="basis-panel"
                aria-selected={tab === name}
                tabIndex={tab === name ? 0 : -1}
                onClick={() => selectTab(name)}
                onKeyDown={(e) => {
                  if (
                    !["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)
                  )
                    return;
                  e.preventDefault();
                  const offset = e.key === "ArrowRight" ? 1 : -1;
                  const next =
                    e.key === "Home"
                      ? tabs[0]
                      : e.key === "End"
                        ? tabs.at(-1)
                        : tabs[
                            (tabs.indexOf(name) + offset + tabs.length) %
                              tabs.length
                          ];
                  selectTab(next);
                  document.getElementById("basis-tab-" + next)?.focus();
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <button
            autoFocus
            className="close"
            aria-label="Đóng biểu đồ"
            onClick={close}
          >
            ×
          </button>
        </header>
        <main
          role="tabpanel"
          id="basis-panel"
          aria-labelledby={"basis-tab-" + tab}
        >
          {" "}
          <h2>
            <span>
              {hit.s}
              <Copy s={hit.s} />
            </span>
            <small>
              {price
                ? "Biến động giá · " + hit.frame
                : titles[hit.kind] + " · 15m"}
            </small>
            <time dateTime={new Date(hit.t).toISOString()}>
              Tín hiệu · {date(hit.t)} VN
            </time>
          </h2>
          {tab === "Volume" && <Volume key={hit.s} symbol={hit.s} />}
          {tab === "Data" && (
            <BasisData
              hit={hit}
              coin={coin}
              HistoryPanel={HistoryPanel}
              actions={actions}
            />
          )}
          {tab === "Chart" && price && <PriceChart hit={hit} />}
          {tab === "Chart" && !price && (
            <>
              {" "}
              <div className="row basis-tools">
                <div>
                  {["Lúc cảnh báo", "Hiện tại"].map((v, j) => (
                    <button
                      key={v}
                      aria-pressed={live === !!j}
                      onClick={() => {
                        if (live !== !!j) setView({ ...view, offset: 0 });
                        mode(!!j);
                      }}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <div className="basis-metrics">
                  {metrics(hit).map(([k, v, c]) => (
                    <div key={k}>
                      {k}
                      <b className={c}>{v}</b>
                    </div>
                  ))}
                </div>
                <div>
                  {[20, 30, 50, 100].map((v) => (
                    <button
                      key={v}
                      aria-pressed={v === view.count}
                      onClick={() => setView({ count: v, offset: 0 })}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              <Chart
                key={String(live)}
                hit={hit}
                view={view}
                setView={setView}
                live={live}
              />
            </>
          )}{" "}
        </main>
      </Drawer>
    </>
  );
}

export { Detail };
