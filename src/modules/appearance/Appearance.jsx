import { themes } from "../../shared/themes.js";
import React, { useEffect, useRef } from "react";
import { useOption } from "../../client/AccountOptions.jsx";
import { animate, preview } from "./scene.js";
import "./appearance.css";

const choices = [
  ["snow", "SNOW", "Tuyết trắng trôi nhẹ theo gió."],
  ["noel", "NOEL", "Tuyết, hộp quà, trái châu và cây thông mini."],
  ["tet", "TẾT", "Vàng kim, hoa mai, hoa đào, lì xì và pháo hoa."],
];

export function Scene({ mode }) {
  const ref = useRef(null);
  useEffect(() => {
    if (mode !== "off") return animate(ref.current, mode);
  }, [mode]);
  return mode === "off" ? null : (
    <canvas ref={ref} className="season-layer" aria-hidden="true" />
  );
}

function Sample({ mode }) {
  const ref = useRef(null);
  useEffect(() => {
    preview(ref.current, mode);
  }, [mode]);
  return <canvas aria-hidden="true" width="720" height="232" ref={ref} />;
}

export function Appearance() {
  const [theme, select] = useOption("theme", "auto");
  const [mode, choose] = useOption("scene", "off");
  return (
    <section className="season-settings">
      <h2>Chủ đề màu</h2>
      <p>
        Tự động dùng vàng cho Tết và tím cho các hiệu ứng khác. Chọn màu riêng
        để giữ khi đổi hiệu ứng.
      </p>
      <div className="theme-grid">
        {Object.entries({
          auto: [
            "Tự động",
            themes[mode === "tet" ? "gold" : "violet"][1],
            "#101019",
            "#302544",
          ],
          ...themes,
        }).map(([id, [name, accent, base, panel]]) => (
          <button
            type="button"
            key={id}
            aria-pressed={theme === id}
            style={{
              "--swatch": accent,
              "--swatch-bg": base,
              "--swatch-panel": panel,
            }}
            onClick={() => select(id)}
          >
            <span aria-hidden="true">
              <b />
              <b />
              <b />
            </span>
            {name}
            <strong>{theme === id ? "✓" : ""}</strong>
          </button>
        ))}
      </div>
      <h2>Hiệu ứng nền</h2>
      <p>
        Chọn một hiệu ứng cho tất cả các trang. Bỏ tích để tắt. Lựa chọn tự lưu
        theo tài khoản.
      </p>
      <div className="season-grid">
        {choices.map(([key, name, text]) => (
          <label key={key} className={mode === key ? "selected" : ""}>
            <Sample mode={key} />
            <div>
              <strong>{name}</strong>
              <input
                type="checkbox"
                aria-label={name}
                checked={mode === key}
                onChange={(e) => choose(e.target.checked ? key : "off")}
              />
            </div>
            <span>{text}</span>
          </label>
        ))}
      </div>
    </section>
  );
}
