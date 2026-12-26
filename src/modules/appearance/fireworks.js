const colors = ["#ff7054", "#ffd568", "#ffb82f"];

// A new shell can take off while the previous sparks are still fading.
export function advanceFireworks(show, elapsed, width, height) {
  if (elapsed >= show.next) {
    const shell = launch(width, height, show.low);
    shell.start = elapsed;
    show.bursts.push(shell);
    show.low = !show.low;
    show.next = elapsed + 2 + 2 * Math.random();
  }
  for (const shell of show.bursts) shell.age = elapsed - shell.start;
  while (show.bursts[0]?.age >= 3) show.bursts.shift();
}

export function launch(width, height, low = false) {
  const edge = Math.random() < 0.5;
  const x = width * ((edge ? 0.22 : 0.6) + Math.random() * 0.18);
  // Alternate high and low shells so wide panels do not hide every burst.
  const y =
    height * (low ? 0.6 + Math.random() * 0.1 : 0.22 + Math.random() * 0.21);
  const radius = 2 * Math.min(150, width * 0.22, height * 0.2);
  const color = colors[Math.floor(Math.random() * 3)];
  const sparks = Array.from({ length: 54 }, (_, i) => {
    const angle = i * 2.4,
      speed = radius * (0.32 + 0.68 * Math.random());
    return {
      dx: Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed,
      life: 1.1 + Math.random() * 0.85,
      color: i % 5 ? color : "#fff3ba",
    };
  });
  return { x, y, height, drift: edge ? 12 : -12, sparks, age: 0 };
}
export function fire(c, b) {
  const { age, x, y, height, sparks } = b;
  c.save();
  c.lineCap = "round";
  c.globalCompositeOperation = "lighter";
  if (age < 1) {
    const bottom = height + 6;
    for (let i = 0; i < 15; i++) {
      const t = age - i * 0.009;
      if (t < 0) break;
      c.globalAlpha = 0.94 * (1 - i / 15);
      c.fillStyle = i ? "#ffab49" : "#fff3b9";
      c.beginPath();
      c.arc(
        x + b.drift * (1 - t),
        bottom - (bottom - y) * t * (1.6 - 0.6 * t),
        i ? 1 : 2,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
  } else {
    const t = age - 1;
    for (const s of sparks) {
      if (t >= s.life) continue;
      c.globalAlpha = 0.88 * (1 - (t / s.life) ** 1.6);
      c.strokeStyle = s.color;
      c.lineWidth = 1.9;
      c.beginPath();
      for (const u of [Math.max(0, t - 0.085), t]) {
        const r = 1 - Math.exp(-2.5 * u);
        c.lineTo(x + s.dx * r, y + s.dy * r + 34 * u * u);
      }
      c.stroke();
      const r = 1 - Math.exp(-2.5 * t);
      c.fillStyle = "#fff2b2";
      c.beginPath();
      c.arc(x + s.dx * r, y + s.dy * r + 34 * t * t, 1.35, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}
