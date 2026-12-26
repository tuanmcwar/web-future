import { paint } from "./art.js";
import { launch, fire } from "./fireworks.js";

const between = (lo, hi) => lo + (hi - lo) * Math.random();
const winter = [
  "giftRed",
  "ballGold",
  "tree",
  "giftGreen",
  "ballRed",
  "giftGold",
  "ballBlue",
  "tree",
];
const spring = ["mai", "dao", "lixi", "mai", "dao"];
function particles(mode, w, h) {
  const items = [];
  const density = Math.min(1.7, (w * h) / 920000);
  if (mode !== "tet") {
    for (let i = 0; i < Math.max(76, Math.round(480 * density)); i++) {
      const z = Math.random() ** 2;
      const flake = z > 0.82 && Math.random() < 0.21;
      items.push({
        kind: flake ? "flake" : "snow",
        size: flake ? between(10, 17) : 1.8 + 6 * z,
        speed: between(18, 26) + 43 * z,
        opacity: between(0.34, 0.55) + 0.33 * z,
        spin: between(-0.38, 0.38),
      });
    }
  }
  if (mode !== "snow") {
    const tet = mode === "tet";
    for (
      let i = 0;
      i < Math.max(12, Math.round((tet ? 50 : 24) * density));
      i++
    ) {
      const kind = tet ? spring[i % spring.length] : winter[i % winter.length];
      const petal = tet && kind !== "lixi";
      const z = Math.random();
      items.push({
        kind,
        size: (petal ? 11 : 20) + z * 17,
        speed: 26 + z * 37,
        opacity: 0.54 + z * 0.4,
        spin: petal ? between(-1, 1) : 0,
      });
    }
  }
  return items.map((item) => ({
    ...item,
    x: between(0, w),
    y: between(-32, h + 32),
    phase: between(0, 6.28),
    wind: between(7, 28),
    freq: between(0.42, 1.2),
  }));
}

export function animate(canvas, mode) {
  const c = canvas.getContext("2d");
  if (!c) return;
  let w = 0,
    h = 0,
    items = [],
    frameId,
    last = null,
    elapsed = 0,
    burst = null,
    low = true,
    next = 0.55;
  function resize() {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (width === w && height === h) return;
    const scale = Math.min(
      window.devicePixelRatio || 1,
      1.5,
      Math.sqrt(2700000 / Math.max(1, width * height)),
    );
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    c.setTransform(scale, 0, 0, scale, 0, 0);
    const list = particles(mode, width, height);
    // Preserve the positions of existing decorations when the sidebar moves.
    if (w && h)
      for (let i = 0; i < Math.min(items.length, list.length); i++) {
        const item = items[i];
        list[i] = {
          ...item,
          x: (item.x * width) / w,
          y: (item.y * height) / h,
        };
      }
    items = list;
    w = width;
    h = height;
    burst = null;
  }
  function step(now) {
    frameId = requestAnimationFrame(step);
    if (last !== null && now - last < 32) return;
    const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    elapsed += dt;
    c.clearRect(0, 0, w, h);
    if (mode === "tet") {
      if (elapsed >= next) {
        burst = launch(w, h, low);
        low = !low;
        next = elapsed + between(3, 6);
      }
      if (burst) {
        burst.age += dt;
        if (burst.age < 3) fire(c, burst);
        else burst = null;
      }
    }
    const wind = 10 * Math.sin(elapsed * 0.66);
    for (const f of items) {
      f.y += dt * f.speed;
      if (f.y > h + 32) {
        f.y = -32;
        f.x = Math.random() * w;
      }
      const phase = f.phase + elapsed * f.freq;
      const x = f.x + Math.sin(phase) * f.wind + wind;
      const angle = f.spin
        ? f.phase + elapsed * f.spin
        : 0.34 * Math.sin(phase);
      paint(c, f.kind, x, f.y, f.size, angle, f.opacity);
    }
  }
  function visibility() {
    cancelAnimationFrame(frameId);
    last = null;
    if (!document.hidden) frameId = requestAnimationFrame(step);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener("visibilitychange", visibility);
  resize();
  visibility();
  return () => {
    observer.disconnect();
    document.removeEventListener("visibilitychange", visibility);
    cancelAnimationFrame(frameId);
  };
}

// Static thumbnails only. The workspace owns the single animation loop.
export function preview(canvas, mode) {
  const c = canvas.getContext("2d");
  if (!c) return;
  const g = c.createLinearGradient(0, 0, 720, 232);
  g.addColorStop(
    0,
    mode === "tet" ? "#521929" : mode === "snow" ? "#1c365c" : "#133e42",
  );
  g.addColorStop(1, mode === "tet" ? "#29142c" : "#12132d");
  c.fillStyle = g;
  c.fillRect(0, 0, 720, 232);
  for (let i = 1; i < 145; i++)
    paint(
      c,
      "snow",
      (i * 271) % 720,
      (i * i * 37 + i * 11) % 232,
      3 + (i % 9),
      0,
      0.28 + (i % 5) / 9,
    );
  const symbols =
    mode === "tet"
      ? ["dao", "mai", "lixi", "dao", "mai"]
      : mode === "noel"
        ? ["ballGold", "giftRed", "tree", "ballRed", "giftGreen"]
        : Array(5).fill("flake");
  if (mode === "tet") {
    for (const x of [125, 554]) {
      const b = launch(720, 232);
      b.x = x;
      b.y = 86;
      b.age = 1.46;
      fire(c, b);
    }
  }
  symbols.forEach((kind, i) =>
    paint(
      c,
      kind,
      [61, 216, 360, 504, 652][i],
      [74, 145, 106, 142, 67][i],
      [54, 94, 150, 84, 58][i],
      [-0.32, 0.24, -0.13, -0.24, 0.38][i],
      i === 0 || i === 4 ? 0.75 : 1,
    ),
  );
}
