async function call(op, rule) {
  const res = await fetch("/action", {
    method: "POST",
    headers: { "X-Dashboard": "1", "Content-Type": "application/json" },
    body: JSON.stringify({ op, rule }),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Lỗi máy chủ");
  return data;
}
const booleanFields = {
  group: "Gộp cùng loại và kỳ quét",
  symbols: "Hiển thị tên coin",
  pause: "Tạm dừng khi trỏ chuột",
  jump: "Nhấp để đến nhóm cảnh báo",
};
const labels = {
  position: "Vị trí",
  duration: "Thời gian hiển thị",
  limit: "Tối đa cùng lúc",
  size: "Kích thước",
};

export { call, booleanFields, labels };
