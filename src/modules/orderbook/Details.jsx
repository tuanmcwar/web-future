import { BookChart } from "../basis/LinkedBasis.jsx";
import { Tabs } from "../../client/components/Tabs.jsx";
import { CoinPicker } from "./CoinPicker.jsx";
import Volume from "../volume/Volume.jsx";
import { useOption } from "../../client/AccountOptions.jsx";
import Drawer from "../../client/components/drawer.jsx";
import Copy from "../../client/components/copy.jsx";
import Analytics from "../analytics/Analytics.jsx";
import React, { useState, useContext } from "react";
import { Context } from "./context.js";
import { time } from "./format.js";
import { Left } from "./Card.jsx";
import { Walls } from "./Walls.jsx";
import { History } from "./History.jsx";

const bookTabs = {
  history: "Lịch sử",
  ratio: "Long/Short",
  chart: "Chart",
  basis: "Basis",
  walls5: "Tường ±5%",
  walls10: "Tường ±10%",
  volume: "Volume",
};

function Details({
  signalTime,
  coin,
  nodes,
  onChoose,
  close,
  act,
  removeCoin,
}) {
  const [tab, setTab] = useState("history");
  const charting = tab === "chart" || tab === "basis";
  const wide = tab === "walls10";
  const [top, setTop] = useOption("wallTop", 5);
  const { ticks, online } = useContext(Context);
  const s = coin.id;
  return (
    <Drawer
      panel="book"
      className={charting ? "book-detail basis-detail" : "book-detail"}
    >
      <header>
        <div className="row">
          <h2>
            <i>▥</i>
            <CoinPicker symbol={s} nodes={nodes} onChoose={onChoose} />
            <Copy key={s} s={s} />
          </h2>
          <button className="close" aria-label="Đóng" onClick={close}>
            ×
          </button>
        </div>
        <Tabs
          group="book-tabs"
          label="Order Book"
          items={bookTabs}
          value={tab}
          change={setTab}
          width={116}
        />
      </header>
      <main key={tab}>
        {charting ? (
          <BookChart
            key={JSON.stringify([s, coin.data.tags, coin.data.pausedHit?.t])}
            s={s}
            tab={tab}
          />
        ) : tab === "volume" ? (
          <Volume symbol={s} />
        ) : tab === "history" ? (
          <History
            heading={
              <>
                <div className="caption">
                  📚 ORDER BOOK HISTORY • {s} <Copy key={s} s={s} />
                </div>
                <div className="mid">
                  <Left expires={coin.data.expires} /> · Hết hạn{" "}
                  {time(coin.data.expires)}
                </div>
              </>
            }
            key={s}
            s={s}
            signalTime={signalTime}
            ob={!!signalTime}
          />
        ) : tab === "ratio" ? (
          <Analytics key={s} s={s} kind="ratio" />
        ) : (
          <>
            <div className="small amber">
              {online
                ? ticks[s]?.status === "Live"
                  ? ""
                  : ticks[s]?.status
                : "Mất kết nối"}
            </div>
            <div className="wall-filter">
              <span
                className="wall-time"
                title={"Hết hạn " + time(coin.data.expires)}
              >
                <Left expires={coin.data.expires} />
                <span className="expiry">
                  {" "}
                  · Hết hạn {time(coin.data.expires)}
                </span>
              </span>
              <span className="wall-label">Tường mua bán mỗi bên</span>
              <div role="group" aria-label="Số tường mỗi bên">
                {[5, 10].map((n) => (
                  <button
                    key={n}
                    aria-pressed={top === n}
                    onClick={() => {
                      setTop(n);
                    }}
                  >
                    Top {n}
                  </button>
                ))}
              </div>
            </div>
            <Walls
              s={s}
              d={online && (wide ? ticks[s]?.data?.wide : ticks[s]?.data)}
              range={wide ? 10 : 5}
              top={top}
            />
          </>
        )}
        {!charting && (
          <div className="actions">
            <button onClick={() => act("renew", s)}>＋ Gia hạn 12h</button>
            <button className="red" onClick={() => removeCoin(s)}>
              Xóa coin
            </button>
          </div>
        )}
      </main>
    </Drawer>
  );
}

export { Details };
