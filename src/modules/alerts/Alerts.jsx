import React, { useState } from "react";
import { Detail } from "../basis/Detail.jsx";
import { Panel } from "./Panel.jsx";

export default function Alerts(props) {
  const [hit, show] = useState(null);
  const [depth, choose] = useState(
    ["buy", "sell"].includes(props.target?.kind),
  );
  return (
    <div className="report alerts" key={String(depth)}>
      <div className="brand alert-tabs">
        <strong>Cảnh báo</strong>
        <button
          type="button"
          aria-pressed={!depth}
          onClick={() => choose(false)}
        >
          Biến động giá
        </button>
        <button type="button" aria-pressed={depth} onClick={() => choose(true)}>
          Order Book
        </button>
      </div>
      <Panel {...props} depth={depth} show={show} />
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
