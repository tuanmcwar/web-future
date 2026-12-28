import { LinkedBasis } from "./LinkedBasis.jsx";
import { Tabs } from "../../client/components/Tabs.jsx";
import { PriceChart } from "../alerts/PriceChart.jsx";
import Volume from "../volume/Volume.jsx";
import BasisData from "./basis-data.jsx";
import Drawer from "../../client/components/drawer.jsx";
import React, { useEffect, useState } from "react";
import Copy from "../../client/components/copy.jsx";
import { titles, date, metrics } from "./display.js";
import { Chart } from "./Chart.jsx";

const priceTabs = ["Chart", "Data", "Volume"],
  basisTabs = ["Basis", ...priceTabs];
function Detail({ hit, close, actions, coin, HistoryPanel }) {
  const depth = hit.kind === "depth";
  const ob = hit.kind === "ob" || depth;
  const price = hit.kind === "price";
  const title = ob
    ? depth
      ? "Chi tiết Order Book"
      : "Chi tiết Order Book Basis"
    : price
      ? "Chi tiết biến động giá"
      : "Chi tiết Basis";
  const tabs = ob
    ? ["Data", "Chart", "Basis", "Volume"]
    : price
      ? ["Chart", "Data", "Basis", "Volume"]
      : basisTabs;
  const [tab, selectTab] = useState(tabs[0]);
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
        panel={ob || price ? "price" : "basis"}
        onBackdrop={close}
        className="past basis-detail"
        role="dialog"
        aria-label={title}
      >
        <header className="row">
          <Tabs
            items={Object.fromEntries(tabs.map((k) => [k, k]))}
            value={tab}
            change={selectTab}
            label={title}
            controls="basis-panel"
            group="detail-tabs"
          />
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
          aria-labelledby={"basis-panel-" + tab}
        >
          {" "}
          <h2>
            <span>
              {hit.s}
              <Copy s={hit.s} />
            </span>
            <small>
              {ob
                ? depth
                  ? "Order Book · 15m · ±5%"
                  : "Order Book Basis · 15m · ±" + hit.depth + "%"
                : price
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
          {tab === "Chart" && <PriceChart hit={hit} />}
          {tab === "Basis" && (ob || price) && <LinkedBasis hit={hit} />}
          {tab === "Basis" && !ob && !price && (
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
