import { request } from "../../exchanges/binance/feed.js";
import { chartSteps, toBar } from "./chart-values.js";

// Binance endTime selects by open time. A larger candle can close AFTER the
// alert, so rebuild its partial OHLC from the 1m bars known at that instant.
export async function candles(
  symbol,
  frame,
  signalTime,
  live,
  get = request,
  now = Date.now(),
  { before = null, limit = 300 } = {},
) {
  if (
    !Object.hasOwn(chartSteps, frame) ||
    !Number.isSafeInteger(signalTime) ||
    signalTime <= 0 ||
    signalTime % 60000 ||
    signalTime > now
  )
    throw Error("Khung hoặc mốc cảnh báo không hợp lệ.");
  const step = chartSteps[frame];
  const end = live ? now : signalTime;
  const boundary = Math.floor(end / step) * step;
  const partial = !live && end > boundary;
  async function read(interval, limit, endTime, startTime) {
    const q = new URLSearchParams({ symbol, interval, limit, endTime });
    if (startTime !== undefined) q.set("startTime", startTime);
    const rows = await get("klines?" + q);
    if (!Array.isArray(rows))
      throw Error("Binance không trả về danh sách nến.");
    const result = [];
    for (const k of rows) {
      if (+k[0] > endTime || +k[0] < startTime) continue;
      const bar = toBar(k, chartSteps[interval]);
      if (!bar || bar.time <= (result.at(-1)?.time ?? 0))
        throw Error("Dữ liệu nến không hợp lệ.");
      result.push(bar);
    }
    return result;
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 300)
    throw Error("Số nến không hợp lệ.");
  if (before !== null) {
    if (
      !Number.isSafeInteger(before) ||
      before <= 0 ||
      before % step !== 0 ||
      before > end
    )
      throw Error("Mốc tải nến không hợp lệ.");
    return { bars: await read(frame, limit, before - 1), partial: false };
  }
  const bars =
    partial && limit === 1
      ? []
      : await read(frame, limit - Number(partial), live ? end : boundary - 1);
  if (partial) {
    const count = (end - boundary) / 60000;
    const parts = await read("1m", count, end - 1, boundary);
    if (parts.length !== count)
      throw Error("Thiếu nến 1m để dựng lại giá tại tín hiệu.");
    bars.push({
      time: boundary / 1000,
      open: parts[0].open,
      high: Math.max(...parts.map((b) => b.high)),
      low: Math.min(...parts.map((b) => b.low)),
      close: parts.at(-1).close,
      ...(parts.every((p) => p.volume != null)
        ? { volume: parts.reduce((v, p) => v + p.volume, 0) }
        : {}),
    });
  }
  if (
    !bars.length ||
    (!live &&
      bars.at(-1).time * 1000 !== Math.floor((signalTime - 1) / step) * step)
  )
    throw Error("Không có nến tại mốc đã chọn.");
  return { bars, partial };
}
