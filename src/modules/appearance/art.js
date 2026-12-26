// Draw once at high resolution. The animation reuses these small transparent tiles.
const cache = new Map();
const tau = Math.PI * 2;
export function tile(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const el = document.createElement("canvas");
  el.width = el.height = 112;
  const c = el.getContext("2d");
  c.translate(56, 56);
  c.lineCap = "round";
  c.lineJoin = "round";
  function path(d, color, line = 0) {
    const p = new Path2D(d);
    if (line) {
      c.strokeStyle = color;
      c.lineWidth = line;
      c.stroke(p);
    } else {
      c.fillStyle = color;
      c.fill(p);
    }
  }
  function dot(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  }
  function gradient(a, b) {
    const g = c.createLinearGradient(-18, -29, 14, 35);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }
  const gold = gradient("#fff9af", "#ffaf26");
  const red = gradient("#ff5545", "#af102f");
  const green = gradient("#63efb5", "#00725a");
  function flower(pink) {
    for (let i = 0; i < 5; i++) {
      c.rotate(tau / 5);
      path(
        pink
          ? "M0 3 Q-34 -18 -10 -42 Q-4 -46 0 -38 Q5 -46 11 -42 Q32 -18 0 3"
          : "M0 3 C-43 -21 -8 -57 14 -38 Q32 -21 0 3",
        gradient(pink ? "#ffe0ee" : "#fff298", pink ? "#eb3670" : "#ff930c"),
      );
      path("M0 0 L-7 -23 L-1 -12 L5 -24 Z", pink ? "#e0376970" : "#fa6e0080");
    }
    dot(0, 0, 7, pink ? "#bc244d" : "#e27513");
    for (let i = 0; i < 10; i++) {
      c.rotate(tau / 10);
      path("M0 0V-14", "#fff2ad", 1.6);
      dot(0, -14, 2.5, "#ffbe2d");
    }
  }
  if (kind === "mai" || kind === "dao") flower(kind === "dao");
  else if (kind === "lixi") {
    path("M-28 -44H28V44H-28Z", red);
    path("M-24 -40H24V40H-24Z M-27 -25Q0 -5 27 -25", gold, 2);
    path("M-28 -44H28V-26Q0 -7 -28 -26Z", "#ff5843");
    dot(0, 8, 19, "#a3122d");
    dot(0, 8, 17, gold);
    path("M-5 3H5V13H-5Z", "#be1527");
    path("M-13 32H13", gold, 2);
  } else if (kind === "tree") {
    path("M-6 25H6V45H-6Z", "#ae7248");
    for (let i = 2; i >= 0; i--) {
      c.save();
      c.translate(0, 19 * i);
      c.scale(0.67 + i * 0.17, 1);
      path("M0 -41L-39 -3Q0 8 39 -3Z", green);
      path("M-29 -11Q0 2 29 -11", "#ffe198", 3);
      dot(i === 1 ? -12 : 10, -12, 4.5, "#ff5762");
      dot(i === 1 ? 12 : -12, -18, 3.4, "#fff39e");
      c.restore();
    }
    path(
      "M0 -52L4 -44L13 -43L6 -36L8 -27L0 -32L-8 -27L-6 -36L-13 -43L-4 -44Z",
      gold,
    );
  } else if (kind.startsWith("gift")) {
    const paper =
      kind === "giftGreen" ? green : kind === "giftGold" ? gold : red;
    const bow = kind === "giftGold" ? red : gold;
    path("M-34 -14H34V38H-34Z", paper);
    path("M-34 -7H34V1H-34Z", "#48002e45");
    path("M-39 -22H39V-5H-39Z", paper);
    path("M-6 -21H6V38H-6Z", bow);
    path("M0 -22C-48 -21 -18 -61 0 -22C18 -61 48 -21 0 -22", bow, 6);
    path("M-35 -19H35", "#ffffff70", 2);
  } else if (kind.startsWith("ball")) {
    path("M-6 -37C-17 -54 17 -54 6 -37", gold, 3);
    path("M-10 -37H10V-24H-10Z", gold);
    dot(
      0,
      6,
      36,
      kind === "ballRed"
        ? red
        : kind === "ballGold"
          ? gold
          : gradient("#95deff", "#3544cc"),
    );
    path("M-34 -2Q0 10 34 -2 M-34 12Q0 24 34 12", "#fff3b4", 3);
    dot(-13, -13, 7, "#ffffff91");
    dot(0, 10, 4, "#fff7d4");
  } else if (kind === "flake") {
    for (let i = 0; i < 6; i++) {
      c.rotate(tau / 6);
      path("M0 0V-44 M-11 -33L0 -21L11 -33", "#e0eeff", 6);
    }
  } else {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 55);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.28, "#e2eeffed");
    g.addColorStop(0.54, "#cadaff59");
    g.addColorStop(1, "#adcfff00");
    dot(0, 0, 55, g);
  }
  cache.set(kind, el);
  return el;
}
export function paint(c, kind, x, y, size, angle, alpha = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalAlpha = alpha;
  c.drawImage(tile(kind), -size / 2, -size / 2, size, size);
  c.restore();
}
