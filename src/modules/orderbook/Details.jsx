import { CoinPicker } from "./CoinPicker.jsx";
import Volume from "../volume/Volume.jsx";
import { preferences } from "../../client/preferences.js";
import Drawer from "../../client/components/drawer.jsx";
import Copy from "../../client/components/copy.jsx";
import Analytics from "../analytics/Analytics.jsx";
import React, { useState, useContext } from "react";
import { Context } from "./context.js";
import { time } from "./format.js";
import { Left } from "./Card.jsx";
import { Walls } from "./Walls.jsx";
import { History } from "./History.jsx";

function Details({ coin, nodes, onChoose, close, act, removeCoin }) {
  const [tab, setTab] = useState(0);
  const [top, setTop] = useState(() =>
    preferences.getItem("wallTop") === "10" ? 10 : 5,
  );
  const { ticks, online } = useContext(Context);
  const s = coin.id;
  return (
    <Drawer panel="book" className="book-detail">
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
        <nav>
          {["Tường ±5%", "Tường ±10%", "Long/Short", "Lịch sử", "Volume"].map(
            (v, i) => (
              <button
                key={i}
                className={tab === i ? "on" : ""}
                onClick={(e) => {
                  setTab(i);
                  e.currentTarget.scrollIntoView({
                    block: "nearest",
                    inline: "nearest",
                  });
                }}
              >
                {v}
              </button>
            ),
          )}
        </nav>
      </header>
      <main key={tab}>
        {tab === 3 && (
          <div className="caption">
            📚 ORDER BOOK HISTORY • {s}
            <Copy key={s} s={s} />
          </div>
        )}
        {tab === 3 && (
          <div className="mid">
            <Left expires={coin.data.expires} /> · Hết hạn{" "}
            {time(coin.data.expires)}
          </div>
        )}
        {tab === 4 ? (
          <Volume symbol={s} />
        ) : tab === 3 ? (
          <History key={s} s={s} />
        ) : tab === 2 ? (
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
                      preferences.setItem("wallTop", String(n));
                    }}
                  >
                    Top {n}
                  </button>
                ))}
              </div>
            </div>
            <Walls
              s={s}
              d={online && (tab === 1 ? ticks[s]?.data?.wide : ticks[s]?.data)}
              range={tab === 1 ? 10 : 5}
              top={top}
            />
          </>
        )}
        <div className="actions">
          <button onClick={() => act("renew", s)}>＋ Gia hạn 12h</button>
          <button className="red" onClick={() => removeCoin(s)}>
            Xóa coin
          </button>
        </div>
      </main>
    </Drawer>
  );
}

export { Details };
