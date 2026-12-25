import { AccountPanel } from "../account/AccountPanel.jsx";
import React, { useState } from "react";
import { Panel } from "./Panel.jsx";

export function Settings({ section, select }) {
  const [tab, choose] = useState("tg");
  return (
    <div className="report alerts preferences">
      <div className="brand alert-tabs">
        <strong>Cài đặt</strong>
        {Object.entries({
          notices: "Thông báo",
          profile: "Tài khoản",
          security: "Bảo mật",
        }).map(([k, v]) => (
          <button
            key={k}
            aria-pressed={section === k}
            onClick={() => select(k)}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="report-body">
        {section !== "notices" ? (
          <AccountPanel key={section} tab={section} choose={select} />
        ) : (
          <>
            <div
              className="channel-tabs"
              role="tablist"
              aria-label="Kênh thông báo"
            >
              {["tg", "web"].map((k) => (
                <button
                  role="tab"
                  aria-selected={tab === k}
                  key={k}
                  onClick={() => choose(k)}
                >
                  {k === "tg" ? "Telegram" : "Web"}
                </button>
              ))}
            </div>
            {["tg", "web"].map((k) => (
              <div role="tabpanel" hidden={tab !== k} key={k}>
                <Panel scope={k} active={tab === k} />
              </div>
            ))}
          </>
        )}{" "}
      </div>
    </div>
  );
}
