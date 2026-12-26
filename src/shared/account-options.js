import { themes } from "./themes.js";
import { settings as tradeSettings } from "../modules/trade/model.js";
import { intervals } from "../modules/search/filter.js";

// Preserve drafts (including an empty threshold) without accepting arbitrary
// objects. The search endpoint still validates a complete scan separately.
export function optionValue(key, value) {
  if (
    key === "theme" &&
    typeof value === "string" &&
    (value === "auto" || Object.hasOwn(themes, value))
  )
    return value;
  if (key === "tradeDefaults") return tradeSettings(value);
  if (key === "scene" && ["off", "snow", "noel", "tet"].includes(value))
    return value;
  if (key === "wallTop" && [5, 10].includes(value)) return value;
  if (
    key === "depthFrame" &&
    typeof value === "string" &&
    Object.hasOwn(intervals, value)
  )
    return value;
  if (key === "search" && value && typeof value === "object") {
    const { frame, mode, latest, date, rules } = value;
    if (
      typeof frame !== "string" ||
      !Object.hasOwn(intervals, frame) ||
      !["AND", "OR"].includes(mode) ||
      typeof latest !== "boolean" ||
      !Array.isArray(rules) ||
      rules.length !== 3 ||
      (date !== undefined &&
        date !== "" &&
        (typeof date !== "string" ||
          !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(date) ||
          !Number.isFinite(Date.parse(date + ":00+07:00"))))
    )
      throw Error("Bộ lọc không hợp lệ");
    return {
      frame,
      mode,
      latest,
      date,
      rules: rules.map((r) => {
        const { enabled, side, op, value } = r || {};
        if (
          typeof enabled !== "boolean" ||
          !["long", "short"].includes(side) ||
          ![">", ">=", "<", "<="].includes(op) ||
          !(
            typeof value === "number" ||
            (typeof value === "string" && value.length <= 32)
          ) ||
          !Number.isFinite(Number(value)) ||
          Number(value) < 0 ||
          Number(value) > 100
        )
          throw Error("Ngưỡng tìm kiếm phải nằm trong khoảng 0–100%.");
        return { enabled, side, op, value };
      }),
    };
  }
  throw Error("Tùy chọn không hợp lệ.");
}
