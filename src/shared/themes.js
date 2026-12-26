// Add one row here. Palette, previews and account validation share the same registry.
export const themes = {
  violet: ["Tím nguyên bản", "#bb9aff", "#101019", "#191825", "#f4efff"],
  gold: ["Vàng Tết", "#ffd05c", "#16110a", "#251d13", "#fff6dc"],
  sky: ["Xanh da trời", "#68caff", "#08131f", "#102336", "#e8f7ff"],
  sunrise: ["Bình minh", "#ffbf80", "#171425", "#2e2234", "#fff0e4"],
  sunset: ["Hoàng hôn", "#ff8c9c", "#160f22", "#301a30", "#ffeff6"],
};
function mix(a, b, w) {
  return (
    "#" +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          parseInt(a.slice(i, i + 2), 16) * (1 - w) +
            parseInt(b.slice(i, i + 2), 16) * w,
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
export function palette(id) {
  const [, accent, base, panel, text] = themes[id] || themes.violet;
  return {
    accent,
    base,
    panel,
    text,
    muted: mix(text, panel, 0.31),
    subtle: mix(text, panel, 0.19),
    shell: mix(base, panel, 0.54),
    inset: mix(base, panel, 0.15),
    raised: mix(panel, accent, 0.06),
    control: mix(panel, accent, 0.09),
    hover: mix(panel, accent, 0.16),
    line: mix(panel, accent, 0.19),
    edge: mix(panel, accent, 0.31),
    focus: mix(panel, accent, 0.58),
    selected: mix(panel, accent, 0.22),
    soft: mix(accent, text, 0.49),
    ink: mix(base, "#000000", 0.36),
    grid: mix(panel, text, 0.09),
  };
}
export function applyPalette(id) {
  const style = document.documentElement.style;
  for (const [key, color] of Object.entries(palette(id)))
    style.setProperty("--" + key, color);
}
export function chartColor(name) {
  return getComputedStyle(document.documentElement)
    .getPropertyValue("--" + name)
    .trim();
}
