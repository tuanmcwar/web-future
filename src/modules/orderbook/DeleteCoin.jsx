import React, { useEffect, useRef } from "react";

function DeleteCoin({ symbol, busy, cancel, remove }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector(".confirm-delete").focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="delete-coin"
      aria-labelledby="delete-title"
      aria-describedby="delete-info"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.repeat || e.isComposing))
          e.preventDefault();
      }}
      onClick={(e) => {
        if (busy || e.target !== e.currentTarget) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < box.left ||
          e.clientX > box.right ||
          e.clientY < box.top ||
          e.clientY > box.bottom
        )
          cancel();
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) cancel();
      }}
    >
      <div className="delete-head">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
        </svg>
        <h2 id="delete-title">Xóa {symbol}?</h2>
        <button
          className="close"
          aria-label="Đóng xác nhận"
          disabled={busy}
          onClick={cancel}
        >
          ×
        </button>
      </div>
      <p id="delete-info">
        Coin và lịch sử Order Book sẽ bị xóa.
        <br />
        Lịch sử cảnh báo vẫn được giữ.
      </p>
      <div className="delete-buttons">
        <button className="cancel-delete" disabled={busy} onClick={cancel}>
          Hủy
        </button>
        <button className="confirm-delete" disabled={busy} onClick={remove}>
          {busy ? "Đang xóa…" : "Xóa coin"}
        </button>
      </div>
    </dialog>
  );
}

export { DeleteCoin };
