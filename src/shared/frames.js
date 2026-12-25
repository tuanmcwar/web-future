export const frames = Object.freeze(
  Object.fromEntries(
    [5, 15, 30, 60, 120, 240, 360, 720, 1440].map((m) => [
      m < 60 ? m + "m" : m === 1440 ? "1d" : m / 60 + "h",
      m * 60000,
    ]),
  ),
);
export const label = (frame) => frame.replace("h", "H").replace("d", "D");
