import React, { useState } from "react";
import { useAccount } from "./session.js";

export function AccountMenu({ open }) {
  const { user, run } = useAccount();
  const [error, fail] = useState("");
  return (
    <>
      <button className="account-link" onClick={open} title={user.display}>
        <b>{user.display.slice(0, 1).toUpperCase()}</b>
        <span>{user.display}</span>
      </button>
      <button
        aria-label="Đăng xuất"
        title="Đăng xuất"
        onClick={() => run("logout").catch((e) => fail(e.message))}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M11 3H4v18h7M9 12h12m-5-5 5 5-5 5" />
        </svg>
        <span>Đăng xuất</span>
      </button>
      {error && <span role="alert">{error}</span>}
    </>
  );
}
