import { Inbox } from "../modules/notifications/Inbox.jsx";
import { Links, BookMenu } from "../modules/orderbook/Links.jsx";
import { applyPalette } from "../shared/themes.js";
import { useTradeTags } from "../modules/orderbook/Tags.jsx";
import { Trade } from "../modules/trade/Trade.jsx";
import { Scene } from "../modules/appearance/Appearance.jsx";
import { useOption } from "./AccountOptions.jsx";
import { useBookFocus } from "../modules/orderbook/useBookFocus.js";
import { useMarketEvents } from "./useMarketEvents.js";
import { preferences } from "./preferences.js";
import { Settings } from "../modules/notifications/Settings.jsx";
import { Toasts } from "../modules/notifications/Toasts.jsx";
import Basis from "../modules/basis/Basis.jsx";
import Alerts from "../modules/alerts/Alerts.jsx";
import Search from "../modules/search/Search.jsx";
import { Sidebar, pages } from "./sidebar.jsx";
import React, { useEffect, useState, useRef } from "react";
import { ReactFlow, Background, Controls, useNodesState } from "@xyflow/react";
import { Context } from "../modules/orderbook/context.js";
import { types } from "../modules/orderbook/Card.jsx";
import { BasisHistory } from "../modules/orderbook/History.jsx";
import { Details } from "../modules/orderbook/Details.jsx";
import { DeleteCoin } from "../modules/orderbook/DeleteCoin.jsx";

function App() {
  const [scene] = useOption("scene", "off");
  const [theme] = useOption("theme", "auto");
  const activeTheme =
    theme === "auto" ? (scene === "tet" ? "gold" : "violet") : theme;
  React.useLayoutEffect(() => {
    applyPalette(activeTheme);
    return () => applyPalette("violet");
  }, [activeTheme]);
  const [target, focusHit] = useState(null);
  const [settingsTab, chooseSettings] = useState("notices");

  const [page, setPage] = useState("book");
  const [mini, setMini] = useState(preferences.getItem("rail") === "mini");
  const [drawer, setDrawer] = useState(false);
  const [mobile, setMobile] = useState(innerWidth <= 760);
  const canvas = useRef();
  useEffect(() => {
    const resize = () => {
      setMobile(innerWidth <= 760);
      setDrawer(false);
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const jumpId = useRef(0);
  async function jumpTag(s, tag, frozen) {
    const ticket = ++jumpId.current;
    if (tag === "TRADE") {
      go("trade");
      focusHit({ symbol: s });
      return;
    }
    try {
      let hit = frozen;
      if (!hit) {
        const r = await fetch("/latest-hit?" + new URLSearchParams({ s, tag }));
        hit = await r.json();
        if (!r.ok) throw Error(hit.error);
      }
      if (ticket !== jumpId.current) return;
      go(tag === "BASIS" ? "basis" : "alerts");
      focusHit({ hit, kind: hit.kind, id: ticket });
    } catch (e) {
      if (ticket === jumpId.current) note(e.message);
    }
  }
  function go(id) {
    jumpId.current++;
    setDrawer(false);
    if (id === page) return;
    focusHit(null);
    if (coin) close();
    setPage(id);
  }
  const [nodes, setNodes, change] = useNodesState([]);
  const { ticks, rev, online, now, serverNow } = useMarketEvents(setNodes);
  const [selected, select] = useState(null),
    [add, setAdd] = useState(false),
    [deleting, setDeleting] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const flow = useRef(),
    prev = useRef(),
    timer = useRef();
  const trades = useTradeTags(page === "book" && nodes.length > 0);
  const [menu, setMenu] = useState(null);
  function openMenu(e, n, group) {
    e.preventDefault();
    e.stopPropagation();
    if (!selected) setMenu({ n, group, x: e.clientX, y: e.clientY });
  }
  const coin = nodes.find((n) => n.id === selected);
  const compact = !mobile && mini;
  useBookFocus(canvas, flow, coin, mobile);
  const [unread, setUnread] = useState(0);
  function openNotice(item) {
    const { kind, s } = item;
    const book = ["buy", "sell"].includes(kind);
    const node = nodes.find((n) => n.id === s);
    if ((book || kind === "ob") && (!node || !item.hasRecord)) return false;
    go(
      book ? "book" : ["pump", "recovery"].includes(kind) ? "basis" : "alerts",
    );
    focusHit({
      kind,
      hit: { ...item, fromInbox: true },
      id: ++jumpId.current,
      back: () => {
        focusHit(null);
        setPage("inbox");
      },
    });
    if (book) open(node);
    return true;
  }
  function close() {
    if (selected && page === "book") target?.back?.();
    select(null);
    if (prev.current) flow.current.setViewport(prev.current);
    prev.current = null;
  }
  function open(n) {
    if (!prev.current) prev.current = flow.current.getViewport();
    select(n.id);
  }
  function note(msg) {
    clearTimeout(timer.current);
    setError(msg);
    timer.current = setTimeout(() => setError(""), 4300);
  }
  useEffect(() => {
    if (selected && !coin) close();
  }, [coin, selected]);
  useEffect(() => {
    const key = (e) => {
      if (deleting || e.defaultPrevented) return;
      if (e.key === "Escape")
        drawer ? setDrawer(false) : add ? setAdd(false) : close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    if (deleting && !nodes.some((n) => n.id === deleting)) setDeleting(null);
  }, [nodes, deleting]);
  async function remove() {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      await act("remove", deleting);
    } finally {
      setDeleting(null);
      setBusy(false);
    }
  }
  async function act(op, name, pos) {
    try {
      const r = await fetch("/action", {
        method: "POST",
        headers: { "X-Dashboard": "1", "Content-Type": "application/json" },
        body: JSON.stringify({ op, name, ...pos }),
      });
      const a = await r.json();
      if (!r.ok) throw Error(a.error);
      if (op === "renew") note("Đã đặt lại thời gian theo dõi thành 12 giờ");
      if (op === "add") {
        setAdd(false);
        if (page !== "book" || coin) note("Đã thêm " + a.s + " vào Order Book");
      }
    } catch (e) {
      note(e.message);
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const name = e.currentTarget.elements.symbol.value;
    await addCoin(name);
  }
  async function addCoin(name) {
    if (busy) return;
    const pos = { x: 0, y: 0 };
    setBusy(true);
    await act("add", name, pos);
    setBusy(false);
  }
  return (
    <Context.Provider
      value={{ ticks, selected, now, rev, online, trades, jumpTag, page }}
    >
      <div
        className={"workspace" + (compact ? " compact" : "")}
        data-scene={scene}
        data-theme={activeTheme}
      >
        <Scene mode={scene} />
        <Toasts
          jump={(i) => {
            setDeleting(null);
            setAdd(false);
            go(["pump", "recovery"].includes(i.kind) ? "basis" : "alerts");
            focusHit({ ...i, id: Date.now() });
            let tries = 0;
            const timer = setInterval(() => {
              const el = document.querySelector(
                '[data-hit="' + i.t + "-" + i.frame + '"]',
              );
              if (el) {
                el.classList.add("notice-target");
                el.scrollIntoView({ block: "start" });
              }
              if (el || ++tries > 50) clearInterval(timer);
            }, 100);
          }}
        />
        <Sidebar
          unread={unread}
          openAccount={() => {
            chooseSettings("profile");
            go("settings");
          }}
          page={page}
          go={go}
          collapsed={compact}
          toggle={() => {
            setMini(!mini);
            preferences.setItem("rail", mini ? "full" : "mini");
          }}
          mobile={mobile}
          drawer={drawer}
          setDrawer={setDrawer}
          online={online}
        />
        <div
          className={coin ? "canvas focused-book" : "canvas"}
          ref={canvas}
          style={{
            opacity: page === "book" ? 1 : 0,
            visibility: page === "book" ? "visible" : "hidden",
          }}
          inert={page !== "book"}
        >
          <ReactFlow
            nodes={nodes}
            nodeTypes={types}
            onNodesChange={change}
            defaultViewport={
              JSON.parse(preferences.getItem("view") || "null") || {
                x: 0,
                y: 0,
                zoom: 1,
              }
            }
            onMoveEnd={(_, v) => {
              if (!prev.current) preferences.setItem("view", JSON.stringify(v));
            }}
            onInit={(f) => {
              flow.current = f;
            }}
            minZoom={0.002}
            proOptions={{ hideAttribution: true }}
            onNodeContextMenu={(e, n) => openMenu(e, n)}
            maxZoom={2}
            nodeDragThreshold={5}
            nodeClickDistance={5}
            nodesConnectable={false}
            nodesDraggable={!coin}
            deleteKeyCode={null}
            onNodeClick={(_, n) => open(n)}
            onNodeDragStop={(_, n) => act("move", n.id, n.position)}
            onPaneClick={close}
          >
            <Links nodes={nodes} focused={!!coin} menu={openMenu} />
            <Background gap={28} size={1.25} color="var(--edge)" />
            <Controls showInteractive={false}>
              {(!mobile || !coin) && (
                <button
                  className="add"
                  disabled={!online}
                  onClick={() => setAdd(true)}
                >
                  ＋　Add
                </button>
              )}
            </Controls>
          </ReactFlow>
          <BookMenu
            value={menu}
            close={() => setMenu(null)}
            act={act}
            remove={setDeleting}
          />
        </div>
        <Inbox
          active={page === "inbox"}
          unread={unread}
          setUnread={setUnread}
          open={openNotice}
        />
        {page === "trade" && (
          <Trade
            initialSymbol={target?.symbol}
            serverNow={serverNow}
            nodes={nodes}
            openSettings={() => {
              chooseSettings("trading");
              go("settings");
            }}
          />
        )}
        {page === "settings" && (
          <Settings section={settingsTab} select={chooseSettings} />
        )}
        {page === "basis" && (
          <Basis
            key={target?.id}
            target={target}
            HistoryPanel={BasisHistory}
            renewCoin={(s) => act("renew", s)}
            nodes={nodes}
            busy={busy || !online}
            addCoin={addCoin}
            removeCoin={setDeleting}
          />
        )}
        {page === "alerts" && (
          <Alerts
            HistoryPanel={BasisHistory}
            renewCoin={(s) => act("renew", s)}
            key={target?.id}
            target={target}
            nodes={nodes}
            busy={busy || !online}
            addCoin={addCoin}
            removeCoin={setDeleting}
          />
        )}
        {page === "search" && (
          <Search nodes={nodes} busy={busy} addCoin={addCoin} online={online} />
        )}
        {page === "book" && (
          <>
            {" "}
            <div className="brand">
              {pages[page]} <span> /　{nodes.length} coin</span>
            </div>
            {!nodes.length && (
              <div className="welcome">
                <i>▥</i>
                <h2>Order Book Depth</h2>
                {online
                  ? "Bấm ＋ Add để theo dõi coin đầu tiên"
                  : "Đang kết nối với máy chủ…"}
              </div>
            )}
            {coin && (
              <Details
                signalTime={
                  target?.back && target.hit.s === coin.id ? target.hit.t : null
                }
                removeCoin={setDeleting}
                nodes={nodes}
                onChoose={select}
                coin={coin}
                close={close}
                act={act}
              />
            )}
          </>
        )}
      </div>
      {deleting && (
        <DeleteCoin
          symbol={deleting}
          busy={busy}
          cancel={() => setDeleting(null)}
          remove={remove}
        />
      )}
      {add && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) setAdd(false);
          }}
        >
          <form onSubmit={submit}>
            <div className="row">
              <h3>Thêm coin</h3>
              <button
                type="button"
                className="close"
                onClick={() => setAdd(false)}
              >
                ×
              </button>
            </div>
            <input
              required
              autoFocus
              name="symbol"
              placeholder="Nhập mã coin, ví dụ BTC"
              autoComplete="off"
            />
            <div className="row small">
              Binance Futures
              <button disabled={busy}>
                {busy ? "Đang kiểm tra…" : "Thêm ↵"}
              </button>
            </div>
          </form>
        </div>
      )}
      {error && <div className="toast">{error}</div>}
    </Context.Provider>
  );
}

export { App };
