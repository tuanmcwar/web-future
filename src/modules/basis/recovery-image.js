import { createCanvas } from "@napi-rs/canvas";

export function drawRecovery(hit, rows) {
  const n = rows.length,
    W = Math.max(1700, n * 66 + 240),
    H = n > 50 ? 1760 : n > 30 ? 1280 : 1020;
  const scale = n <= 30 ? 2 : 1;
  const canvas = createCanvas(W * scale, H * scale),
    c = canvas.getContext("2d");
  c.scale(scale, scale);
  const muted = "#afbed4",
    white = "#f5f7ff",
    blue = "#41c4ff",
    red = "#ff7688",
    green = "#50dfb5",
    yellow = "#ffcf61";
  function fill(color, ...r) {
    c.fillStyle = color;
    c.fillRect(...r);
  }
  function text(
    t,
    x,
    y,
    color = muted,
    size = 20,
    align = "center",
    bold = false,
  ) {
    c.font =
      (bold ? "bold " : "") + size + 'px "Arial","DejaVu Sans",sans-serif';
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = "middle";
    if (bold && String(t).endsWith("%")) {
      c.lineWidth = 5;
      c.lineJoin = "round";
      c.strokeStyle = "#10111c";
      c.setLineDash([]);
      c.strokeText(t, x, y);
    }
    c.fillText(t, x, y);
  }
  function line(x, y, a, b, color, w = 1, dash = []) {
    c.beginPath();
    c.setLineDash(dash);
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function dot(x, y, color, r) {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fillStyle = color;
    c.fill();
  }
  const iso = (t) => new Date(t + 25200000).toISOString(),
    clock = (t) => iso(t).slice(11, 16),
    date = iso(hit.t);
  fill("#10111c", 0, 0, W, H);
  text(hit.s, 52, 57, white, 36, "left", true);
  text("Basis Recovery   ·   15m   ·   " + n + " nến", W / 2, 57, muted, 26);
  text(
    date.slice(8, 10) +
      "/" +
      date.slice(5, 7) +
      "   ·   " +
      clock(hit.t) +
      " VN",
    W - 50,
    57,
    muted,
    25,
    "right",
  );
  [
    ["Futures", blue],
    ["Index", white],
    ["Basis ≤ " + hit.rule.trigger + "%", red],
    ["Hồi phục", green],
    ["Đáy Close", yellow],
  ].forEach(([label, color], j) => {
    const x = 55 + (j * (W - 205)) / 5;
    dot(x, 119, color, 7);
    text(label, x + 20, 119, color, 22, "left");
  });
  const all = rows.flatMap((a) => [a.f, a.i]),
    min = Math.min(...all),
    max = Math.max(...all),
    range = max - min || max * 0.01;
  const step = (W - 265) / (n - 1),
    X = (j) => 185 + j * step,
    Y = (v) => H - 195 - ((v - min) / range) * (H - 435);
  fill("#153537", X(n - 1) - step * 0.46, 170, step * 0.92, H - 300);
  const angle =
    ((n <= 20 ? 0 : n <= 30 ? 45 : n <= 50 ? 60 : 90) * Math.PI) / 180;
  text("Giá (USDT)", W - 50, 119, muted, 20, "right");
  for (const [j, a] of rows.entries()) {
    const x = X(j),
      hour = clock(a.t).endsWith(":00"),
      last = j === n - 1;
    line(
      x,
      170,
      x,
      H - 130,
      hour ? "#414858" : "#30354a",
      hour ? 1.4 : 1,
      hour ? [] : [4, 7],
    );
    c.save();
    c.translate(x, H - (angle ? 104 : 84));
    c.rotate(-angle);
    text(
      clock(a.t),
      0,
      0,
      last ? green : hour ? white : muted,
      21,
      angle ? "right" : "center",
      hour || last,
    );
    c.restore();
  }
  line(165, H - 130, W - 30, H - 130, "#494d61");
  for (let k = 0; k <= 6; k++) {
    const v = min + (range * k) / 6,
      y = Y(v);
    line(165, y, W - 30, y, "#303044");
    text(Number(v.toPrecision(8)).toString(), 150, y, muted, 18, "right");
  }

  for (const [j, a] of rows.entries()) {
    const x = X(j),
      f = Y(a.f),
      i = Y(a.i),
      last = j === n - 1,
      active = a.b <= hit.rule.trigger;
    line(x, f, x, i, last ? green : active ? red : muted, 2, [6, 6]);
    if (j && a.t - rows[j - 1].t === 900000)
      for (const [k, color] of [
        ["f", blue],
        ["i", white],
      ])
        line(X(j - 1), Y(rows[j - 1][k]), x, Y(a[k]), color, 3);
    dot(x, f, blue, 5);
    dot(x, i, white, 5);
    if (hit.lowTime === a.t) dot(x, f, yellow, 9);
  }
  // Keep each percentage centred on its connector, even for a narrow spread.
  for (const [j, a] of rows.entries()) {
    const label = (a.b > 0 ? "+" : "") + a.b.toFixed(2) + "%",
      last = j === n - 1;
    const color = last ? green : a.b <= hit.rule.trigger ? red : white;
    let size = last ? 19 : 17;
    do {
      c.font = "bold " + size + 'px "Arial","DejaVu Sans",sans-serif';
      if (c.measureText(label).width <= step - 6) break;
      size--;
    } while (size > 9);
    text(label, X(j), (Y(a.f) + Y(a.i)) / 2, color, size, "center", true);
  }
  return canvas.toBuffer("image/png");
}
