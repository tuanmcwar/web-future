import { Tabs } from "../../client/components/Tabs.jsx";
import React, { useState } from "react";
import { Detail } from "../basis/Detail.jsx";
import { Panel } from "./Panel.jsx";

export default function Alerts(props) {
  const [hit, show] = useState(null);
  const [depth, choose] = useState(
    ["buy", "sell"].includes(props.target?.kind),
  );
  return (
    <div className="report alerts">
      <div className="brand alert-tabs">
        <strong>Cảnh báo</strong>
        <Tabs
          label="Cảnh báo"
          items={["Biến động giá", "Order Book"]}
          width={140}
          value={+depth}
          change={(i) => choose(!!i)}
        />
      </div>
      <Panel key={String(depth)} {...props} depth={depth} show={show} />
      {hit && (
        <Detail
          hit={hit}
          close={() => show(null)}
          actions={props}
          coin={props.nodes.find((n) => n.id === hit.s)}
          HistoryPanel={props.HistoryPanel}
        />
      )}
    </div>
  );
}
