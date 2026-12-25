import React, { useEffect, useRef, useState } from "react";

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  const previous = document.activeElement;
  const field = document.createElement("textarea");
  field.value = text;
  field.readOnly = true;
  field.style.cssText =
    "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
  document.body.append(field);
  try {
    field.focus();
    field.select();
    field.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    previous?.focus({ preventScroll: true });
  }
}
export default function Copy({ s }) {
  const [ok, set] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const text = s.replace(/\.P$/i, "");
  const stop = (e) => e.stopPropagation();
  async function click(e) {
    stop(e);
    if (!(await copyText(text))) {
      window.prompt("Không thể tự sao chép. Hãy sao chép mã bên dưới.", text);
      return;
    }
    clearTimeout(timer.current);
    set(true);
    timer.current = setTimeout(() => set(false), 1500);
  }
  const title = (ok ? "Đã sao chép " : "Sao chép ") + text;
  return (
    <button
      type="button"
      aria-label={title}
      title={title}
      className={"copy-code nodrag nopan" + (ok ? " copied" : "")}
      onPointerDown={stop}
      onMouseDown={stop}
      onKeyDown={stop}
      onDoubleClick={stop}
      onClick={click}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {ok ? (
          <path d="M4 12l5 5L20 6" />
        ) : (
          <>
            <rect x="8" y="8" width="13" height="13" rx="2.5" />
            <path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2" />
          </>
        )}
      </svg>
    </button>
  );
}
