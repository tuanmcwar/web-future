export const titles = {
  price: "Biến động giá",
  ob: "Order Book Basis",
  buy: "Order Book đảo chiều BUY",
  sell: "Order Book đảo chiều SELL",
  pump: "Basis Pump",
  recovery: "Basis Recovery",
};
export const kinds = Object.keys(titles);
export const defaults = {
  position: "bottom-right",
  duration: 10,
  limit: 5,
  size: "medium",
  opacity: 100,
  group: true,
  symbols: true,
  pause: true,
  jump: true,
  colors: {
    price: "#68bafb",
    ob: "#69ccff",
    buy: "#4bd6aa",
    sell: "#ff7287",
    pump: "#c09bff",
    recovery: "#ffca68",
  },
};
export const choices = {
  position: {
    "bottom-right": "Dưới bên phải",
    "bottom-left": "Dưới bên trái",
    "top-right": "Trên bên phải",
    "top-left": "Trên bên trái",
  },
  duration: {
    5: "5 giây",
    10: "10 giây",
    15: "15 giây",
    30: "30 giây",
    60: "60 giây",
    0: "Không tự đóng",
  },
  limit: { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 8: 8, 10: 10 },
  size: { small: "Nhỏ", medium: "Vừa", large: "Lớn" },
};
export function validateDisplay(d) {
  const requireValid = (x) => {
    if (!x) throw Error("Tùy chỉnh thông báo Web không hợp lệ");
  };
  const result = { colors: {} };
  for (const key of Object.keys(choices)) {
    requireValid(
      typeof d[key] === typeof defaults[key] &&
        Object.hasOwn(choices[key], d[key]),
    );
    result[key] = d[key];
  }
  for (const key of ["group", "pause", "symbols", "jump"]) {
    requireValid(typeof d[key] === "boolean");
    result[key] = d[key];
  }
  requireValid(
    Number.isInteger(d.opacity) && d.opacity >= 30 && d.opacity <= 100,
  );
  result.opacity = d.opacity;
  for (const k of kinds) {
    requireValid(
      typeof d.colors?.[k] === "string" && /^#[0-9a-f]{6}$/i.test(d.colors[k]),
    );
    result.colors[k] = d.colors[k];
  }
  return result;
}
export function selected(list) {
  if (!Array.isArray(list) || list.some((k) => !kinds.includes(k)))
    throw Error("Loại thông báo không hợp lệ");
  return kinds.filter((k) => list.includes(k));
}
