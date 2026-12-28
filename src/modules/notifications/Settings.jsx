import { TradingSettings } from "../trade/TradingSettings.jsx";
import { Appearance } from "../appearance/Appearance.jsx";
import { Tabs } from "../../client/components/Tabs.jsx";
import { AccountPanel } from "../account/AccountPanel.jsx";
import React, { useState } from "react";
import { Panel } from "./Panel.jsx";

export function Settings({ section, select }) {
  const [tab, choose] = useState("tg");
  return (
    <div className="report alerts preferences">
      <div className="brand alert-tabs">
        <strong>Cài đặt</strong>
        <Tabs
          label="Cài đặt"
          group="settings-tabs"
          items={{
            notices: "Thông báo",
            profile: "Tài khoản",
            security: "Bảo mật",
            appearance: "Giao diện",
            trading: "Trading",
          }}
          value={section}
          change={select}
          width={116}
        />
      </div>
      <div className="report-body">
        {section === "trading" ? (
          <TradingSettings choose={select} />
        ) : section === "appearance" ? (
          <Appearance />
        ) : section !== "notices" ? (
          <AccountPanel key={section} tab={section} choose={select} />
        ) : (
          <>
            <Tabs
              group="channel-tabs"
              label="Kênh thông báo"
              items={{ tg: "Telegram", web: "Web" }}
              value={tab}
              change={choose}
              width={102}
            />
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
