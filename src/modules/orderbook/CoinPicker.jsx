import { watchTags } from "./history-tags.js";
import React, {
  useState,
  useRef,
  useEffect,
  useId,
  useLayoutEffect,
} from "react";
import { symbolOf } from "../../shared/market.js";
import { matchingSymbols } from "./focus.js";

export function CoinPicker({ symbol, nodes, onChoose, allowNew = false }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, mark] = useState(symbol);
  const root = useRef(null),
    trigger = useRef(null),
    list = useRef(null);
  const listId = useId();
  const bySymbol = new Map(nodes.map((n) => [n.id, n]));
  const matches = matchingSymbols(nodes, query);
  let candidate;
  if (allowNew && query.trim()) {
    try {
      candidate = symbolOf(query);
    } catch {}
    if (candidate && !matches.includes(candidate)) matches.unshift(candidate);
  }
  const active = matches.includes(highlight)
    ? highlight
    : candidate || matches[0];
  function show() {
    setQuery("");
    mark(symbol);
    setOpen(true);
  }
  function dismiss() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  function choose(s) {
    if (!matches.includes(s)) return;
    onChoose(s);
    dismiss();
  }
  useEffect(() => {
    if (!open) return;
    function outside(e) {
      if (!root.current?.contains(e.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (open)
      list.current
        ?.querySelector(".is-active")
        ?.scrollIntoView({ block: "nearest" });
  }, [open, active, query]);
  function keys(e) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      dismiss();
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(active);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = matches.length;
      if (n)
        mark(
          matches[
            (matches.indexOf(active) + (e.key === "ArrowDown" ? 1 : -1) + n) % n
          ],
        );
    }
  }
  return (
    <span ref={root} className="coin-picker">
      <button
        type="button"
        className="coin-trigger"
        ref={trigger}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? dismiss() : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            show();
          }
        }}
      >
        <span>{symbol}</span>
        <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
          <path
            d="M3 6l6 6 6-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open && (
        <span className="coin-popup">
          <span className="coin-count">
            Đang theo dõi <b>{nodes.length}</b>
          </span>
          <span className="coin-filter">
            <svg
              width="17"
              height="17"
              viewBox="0 0 20 20"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <circle cx="8" cy="8" r="6" />
              <path d="M12.5 12.5L18 18" />
            </svg>
            <input
              autoFocus
              type="text"
              role="combobox"
              aria-label="Tìm coin"
              placeholder={
                allowNew ? "Nhập mã coin rồi nhấn Enter" : "Tìm coin…"
              }
              autoComplete="off"
              spellCheck={false}
              aria-autocomplete="list"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={active ? listId + active : undefined}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                mark(null);
              }}
              onKeyDown={keys}
            />
          </span>
          <span
            id={listId}
            ref={list}
            role="listbox"
            aria-label="Coin đang theo dõi"
            className="coin-options"
          >
            {matches.map((s) => (
              <span
                role="option"
                aria-selected={symbol === s}
                id={listId + s}
                key={s}
                className={active === s ? "is-active" : ""}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(s)}
              >
                {s}
                <span className="watch-tags">
                  {watchTags(bySymbol.get(s)).map((tag) => (
                    <b className="report-tag" data-tag={tag} key={tag}>
                      {tag}
                    </b>
                  ))}
                </span>
                {allowNew &&
                  s === candidate &&
                  !nodes.some((n) => n.id === s) &&
                  s !== symbol && <small>Mở chart ↵</small>}
                {s === symbol && <span aria-hidden="true">✓</span>}
              </span>
            ))}
          </span>
          {!matches.length && (
            <span className="coin-empty" role="status">
              Không tìm thấy coin
            </span>
          )}
        </span>
      )}
    </span>
  );
}
