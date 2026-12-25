import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
} from "react";
import { preferences } from "./preferences.js";
import { optionValue } from "../shared/account-options.js";
import { savedKey } from "../modules/search/criteria.js";

const Options = createContext(null);
export function useOption(key, fallback) {
  const { values, change } = useContext(Options);
  return [values[key] ?? fallback, (value) => change(key, value)];
}

function legacy(values) {
  const patch = {};
  for (const key of ["wallTop", "depthFrame", "search"]) {
    if (Object.hasOwn(values, key)) continue;
    try {
      const raw = preferences.getItem(key === "search" ? savedKey : key);
      if (raw !== null)
        patch[key] = optionValue(
          key,
          key === "depthFrame" ? raw : JSON.parse(raw),
        );
    } catch {
      /* Ignore invalid or inaccessible legacy browser data. */
    }
  }
  return patch;
}

export function AccountOptions({ snapshot, children }) {
  const [remote, setRemote] = useState(snapshot);
  const [edits, show] = useState(() => legacy(snapshot.values));
  const [error, warn] = useState("");
  const queue = useRef({ seed: edits, patch: {}, busy: false, closed: false });
  function accept(data) {
    setRemote((old) => (data.version > old.version ? data : old));
  }
  useEffect(() => accept(snapshot), [snapshot]);
  useEffect(() => {
    const q = queue.current;
    q.closed = false;
    send();
    return () => {
      q.closed = true;
    };
  }, []);
  // Serialize writes, merging edits made while another request is in flight.
  async function send() {
    const q = queue.current;
    if (q.busy || q.closed) return;
    q.busy = true;
    try {
      while (!q.closed) {
        const seed = Object.keys(q.seed).length > 0;
        const patch = seed ? q.seed : q.patch;
        if (!Object.keys(patch).length) break;
        const res = await fetch("/action", {
          method: "POST",
          keepalive: true,
          headers: { "X-Dashboard": "1", "Content-Type": "application/json" },
          body: JSON.stringify({ op: "saveOptions", patch, seed }),
        });
        const result = await res.json();
        if (!res.ok) {
          if (res.status === 401)
            window.dispatchEvent(new Event("session-ended"));
          if (!seed && q.patch !== patch && res.status === 400) continue;
          throw Error(result.error || "Không lưu được tùy chọn.");
        }
        if (q.closed) return;
        accept(result);
        if (seed) q.seed = {};
        else
          for (const key of Object.keys(patch)) {
            if (q.patch[key] === patch[key]) delete q.patch[key];
          }
        show({ ...q.patch });
        warn("");
      }
    } catch (e) {
      warn(e.message);
    } finally {
      q.busy = false;
    }
  }
  function change(key, value) {
    const q = queue.current;
    q.patch = { ...q.patch, [key]: value };
    show((prev) => ({ ...prev, [key]: value }));
    send();
  }
  return (
    <Options.Provider
      value={{ values: { ...remote.values, ...edits }, change }}
    >
      {children}
      {error && (
        <div role="alert" className="option-error">
          Chưa đồng bộ tùy chọn. {error} <button onClick={send}>Thử lại</button>
        </div>
      )}
    </Options.Provider>
  );
}
