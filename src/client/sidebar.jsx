import { AccountMenu } from "../modules/account/AccountMenu.jsx";
import React from "react";

export const pages = {
  book: "Order Book",
  basis: "Basis",
  alerts: "Cảnh báo",
  search: "Tìm kiếm",
  trade: "Trade",
  inbox: "Thông báo",
  settings: "Cài đặt",
};
const paths = {
  inbox: "M3 14L6 4h12l3 10v6H3zM3 14h5l2 3h4l2-3h5",
  trade:
    "M5 3v5m0 8v5M2 8h6v8H2zM13 2v3m0 9v5M10 5h6v9h-6zM21 7v5m0 6v4M19 12h4v6h-4z",
  settings:
    "M4 6h7m4 0h5M4 12h3m4 0h9M4 18h10m4 0h2M15 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  basis: "M3 3v18h18M4 16l5-7 4 5 8-10M16 4h5v5",
  search: "M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0",
  book: "M3 4h18v16H3z M3 10h18 M3 15h18 M12 4v16",
  alerts: "M18 8a6 6 0 0 0-12 0c0 5-2 7-3 9h18c-1-2-3-4-3-9M10 21h4",
  menu: "M3 5h18M3 12h18M3 19h18",
  fold: "M3 4h18v16H3zM9 4v16M16 9l-3 3 3 3",
  expand: "M3 4h18v16H3zM9 4v16M14 9l3 3-3 3",
  mark: "M3 18V9h4v9M10 18V3h4v15M17 18v-6h4v6M2 21h20",
};
function Icon({ name }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Sidebar({
  unread,
  openAccount,
  page,
  go,
  collapsed,
  toggle,
  mobile,
  drawer,
  setDrawer,
  online,
}) {
  return (
    <>
      {mobile && (
        <button
          className="hamburger"
          aria-label="Mở menu"
          aria-expanded={drawer}
          onClick={() => setDrawer(true)}
        >
          <Icon name="menu" />
        </button>
      )}
      {mobile && drawer && (
        <div className="scrim" onClick={() => setDrawer(false)} />
      )}
      {(!mobile || drawer) && (
        <div role="navigation" aria-label="Chức năng" className="rail">
          <div className="rail-title">
            <span>
              <Icon name="mark" />
            </span>
            <strong>Future</strong>
            <button
              className="fold"
              aria-label={
                mobile ? "Đóng menu" : collapsed ? "Mở rộng" : "Thu gọn"
              }
              onClick={mobile ? () => setDrawer(false) : toggle}
            >
              <Icon name={collapsed ? "expand" : "fold"} />
            </button>
          </div>
          {Object.entries(pages).map(([id, label]) => (
            <button
              key={id}
              title={label}
              aria-label={label}
              aria-current={id === page ? "page" : undefined}
              onClick={() => go(id)}
            >
              <Icon name={id} />
              <span>{label}</span>
              {id === "inbox" && unread > 0 && (
                <b className="unread-count" title={unread + " chưa đọc"}>
                  {unread > 99 ? "99+" : unread}
                </b>
              )}
            </button>
          ))}
          <div
            className="rail-state"
            title={online ? "Đã kết nối máy chủ" : "Đang kết nối"}
          >
            <b className={online ? "green" : "amber"}>●</b>
            <span>{online ? "Đã kết nối máy chủ" : "Đang kết nối"}</span>
          </div>
          <AccountMenu open={openAccount} />
        </div>
      )}
    </>
  );
}
