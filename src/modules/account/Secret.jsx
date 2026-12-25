import React, { useState } from "react";

function Secret({ label, name, auto = "current-password", fresh = false }) {
  const [visible, show] = useState(false);
  return (
    <label>
      {label}
      <div className="secret-field">
        <input
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={auto}
          required
          minLength={fresh ? 12 : 1}
          maxLength={128}
        />
        <button
          type="button"
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          onClick={() => show(!visible)}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {visible && <path d="M3 3L21 21" />}
          </svg>
        </button>
      </div>
    </label>
  );
}

export { Secret };
