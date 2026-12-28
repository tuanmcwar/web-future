import { Tabs } from "../../client/components/Tabs.jsx";
import React, { useState } from "react";
import { Detail } from "../basis/Detail.jsx";
import { Panel } from "./Panel.jsx";

export default function Alerts(props) {
  const [hit, show] = useState(props.target?.hit ?? null);
  const [depth, choose] = useState(
    props.target?.kind === "ob"
      ? 1
      : ["buy", "sell"].includes(props.target?.kind)
        ? 2
        : 0,
  );
  return (
    <div className="report alerts">
      <div className="brand alert-tabs">
        <strong>Cảnh báo</strong>
        <Tabs
          label="Cảnh báo"
          items={["Biến động giá", "Order Book Basis", "Order Book"]}
          width={140}
          value={+depth}
          change={choose}
        />
      </div>
      <Panel
        key={String(depth)}
        {...props}
        depth={!!depth}
        ob={depth === 1}
        show={show}
      />
      {hit && (
        <Detail
          hit={hit}
          close={props.target?.back ?? (() => show(null))}
          actions={props}
          coin={props.nodes.find((n) => n.id === hit.s)}
          HistoryPanel={props.HistoryPanel}
        />
      )}
    </div>
  );
}
