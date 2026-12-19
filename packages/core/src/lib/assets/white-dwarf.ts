// Prepared optical artwork for the D-star composition. No canvas is built in a paint call.
export interface WhiteDwarfAppearance {
  /** Complete optical radius, in multiples of the physical radius. */
  readonly extent: number;
  drawWorld(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    timeSec: number,
  ): void;
  drawFx(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    timeSec: number,
  ): void;
  drawLfx(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    timeSec: number,
  ): void;
}

type Palette = { core: string; inner: string; outer: string; accent: string };
const anchors: readonly Palette[] = [
  { core: "#fffaf0", inner: "#f5ebd6", outer: "#d6c8b2", accent: "#ffe6be" },
  { core: "#ffffff", inner: "#d8f2ff", outer: "#8cd0ff", accent: "#9ee8ff" },
  { core: "#f2f8ff", inner: "#bde0ff", outer: "#7ea8ff", accent: "#c2b8ff" },
];
const tau = Math.PI * 2;
const size = 768;
const center = size / 2;
const unit = 120;
const extent = center / unit;
const frames = 32;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const fract = (v: number) => v - Math.floor(v);
const hash = (v: number) => fract(Math.sin(v * 127.1 + 311.7) * 43758.5453123);

function mix(a: string, b: string, t: number): string {
  const channel = (i: number) =>
    Math.round(
      parseInt(a.slice(i, i + 2), 16) * (1 - t) +
        parseInt(b.slice(i, i + 2), 16) * t,
    )
      .toString(16)
      .padStart(2, "0");
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}
function alpha(color: string, a: number): string {
  return `rgba(${parseInt(color.slice(1, 3), 16)}, ${parseInt(color.slice(3, 5), 16)}, ${parseInt(color.slice(5, 7), 16)}, ${a})`;
}
/** Study palette interpolated by physical temperature, not field or body radius. */
export function whiteDwarfPalette(temperature: number): Palette {
  const t = Number.isFinite(temperature)
    ? clamp(temperature, 7500, 45000)
    : 25000;
  const low = t <= 25000 ? anchors[0] : anchors[1];
  const high = t <= 25000 ? anchors[1] : anchors[2];
  const f = t <= 25000 ? (t - 7500) / 17500 : (t - 25000) / 20000;
  return {
    core: mix(low.core, high.core, f),
    inner: mix(low.inner, high.inner, f),
    outer: mix(low.outer, high.outer, f),
    accent: mix(low.accent, high.accent, f),
  };
}

function surface(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = size / 2;
  canvas.height = size / 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to prepare white dwarf artwork");
  ctx.scale(0.5, 0.5);
  ctx.translate(center, center);
  return [canvas, ctx];
}
function disk(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, tau);
  ctx.fill();
}
function radial(
  ctx: CanvasRenderingContext2D,
  inner: number,
  outer: number,
  stops: readonly (readonly [number, string])[],
): void {
  const g = ctx.createRadialGradient(0, 0, inner, 0, 0, outer);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  disk(ctx, outer);
}
function corona(
  outer: number,
  inner: number,
  lobes: readonly (readonly [number, number, number])[],
  base: string,
  color: string,
  min: number,
  max: number,
): HTMLCanvasElement {
  const [canvas, ctx] = surface();
  const g = ctx.createConicGradient(0, 0, 0);
  for (let i = 0; i <= 64; i++) {
    const theta = (i / 64) * tau;
    let energy = 0;
    for (const [angle, width, amp] of lobes) {
      const d = Math.abs(
        Math.atan2(Math.sin(theta - angle), Math.cos(theta - angle)),
      );
      energy += amp * Math.exp(-((d / width) ** 2));
    }
    const w = clamp(energy * 0.9, 0, 1);
    g.addColorStop(
      i / 64,
      alpha(mix(base, color, w * 0.75), min + (max - min) * w),
    );
  }
  ctx.fillStyle = g;
  ctx.fillRect(-center, -center, size, size);
  ctx.globalCompositeOperation = "destination-in";
  const mask = ctx.createRadialGradient(0, 0, 0, 0, 0, outer);
  for (const [at, color] of [
    [0, "transparent"],
    [(inner / outer) * 0.92, "transparent"],
    [unit / outer, "#fff"],
    [unit / outer + (1 - unit / outer) * 0.42, "rgba(255,255,255,0.56)"],
    [unit / outer + (1 - unit / outer) * 0.76, "rgba(255,255,255,0.18)"],
    [1, "transparent"],
  ] as const)
    mask.addColorStop(at, color);
  ctx.fillStyle = mask;
  ctx.fillRect(-center, -center, size, size);
  return canvas;
}
function stamp(
  ctx: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  x: number,
  y: number,
  radius: number,
  angle = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(
    image,
    -extent * radius,
    -extent * radius,
    2 * extent * radius,
    2 * extent * radius,
  );
  ctx.restore();
}
function valid(x: number, y: number, radius: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    Number.isFinite(radius) &&
    radius > 0
  );
}

/** Prepare once per stellar appearance, outside the frame loop. Callers cull using extent * radius. */
export function prepareWhiteDwarfAppearance(
  temperature: number,
): WhiteDwarfAppearance {
  const p = whiteDwarfPalette(temperature);
  const [world, w] = surface();
  radial(w, 0, unit, [
    [0, "#ffffff"],
    [0.78, "#ffffff"],
    [0.9, mix("#ffffff", p.core, 0.5)],
    [0.96, p.inner],
    [1, mix(p.inner, p.outer, 0.2)],
  ]);
  for (const [width, color] of [
    [3.8, alpha(p.inner, 0.22)],
    [1.2, alpha(mix("#ffffff", p.inner, 0.35), 0.85)],
  ] as const) {
    w.strokeStyle = color;
    w.lineWidth = width;
    w.beginPath();
    w.arc(0, 0, unit - 0.7, 0, tau);
    w.stroke();
  }
  const [fx, f] = surface();
  const limbT = (1 - 0.6) / (3.1 - 0.6);
  radial(f, unit * 0.6, unit * 3.1, [
    [0, alpha(p.inner, 0.13)],
    [limbT, alpha(p.inner, 0.16)],
    [limbT + (1 - limbT) * 0.3, alpha(mix(p.inner, p.outer, 0.55), 0.075)],
    [limbT + (1 - limbT) * 0.6, alpha(p.outer, 0.032)],
    [limbT + (1 - limbT) * 0.82, alpha(p.outer, 0.012)],
    [1, alpha(p.outer, 0)],
  ]);
  const [limb, l] = surface();
  const lt = 0.16 / 0.44;
  radial(l, unit * 0.84, unit * 1.28, [
    [0, alpha("#ffffff", 0.52)],
    [lt * 0.82, alpha(mix("#ffffff", p.inner, 0.4), 0.42)],
    [lt, alpha(p.inner, 0.34)],
    [lt + (1 - lt) * 0.52, alpha(p.outer, 0.11)],
    [1, alpha(p.outer, 0)],
  ]);
  l.strokeStyle = alpha(p.core, 0.36);
  l.lineWidth = 1.92;
  l.beginPath();
  l.arc(0, 0, unit * 1.005, 0, tau);
  l.stroke();
  const a = corona(
    unit * 1.95,
    unit * 0.92,
    [
      [0.55, 0.72, 0.92],
      [2.75, 0.58, 0.74],
      [4.65, 0.85, 0.62],
    ],
    p.outer,
    p.inner,
    0.025,
    0.19,
  );
  const b = corona(
    unit * 1.58,
    unit * 0.96,
    [
      [1.25, 0.64, 0.88],
      [3.9, 0.7, 0.95],
    ],
    p.inner,
    p.accent,
    0.02,
    0.18,
  );
  const [glare, g] = surface();
  function shaft(
    length: number,
    width: number,
    angle: number,
    core: string,
    tip: string,
    opacity: number,
  ) {
    g.save();
    g.rotate(angle);
    const grad = g.createLinearGradient(-length, 0, length, 0);
    for (const [at, factor] of [
      [0, 0],
      [0.18, 0.16],
      [0.36, 0.52],
      [0.5, 1],
      [0.64, 0.52],
      [0.82, 0.16],
      [1, 0],
    ] as const)
      grad.addColorStop(at, alpha(at === 0.5 ? core : tip, opacity * factor));
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-length, 0);
    for (let i = 1; i <= 8; i++) {
      const u = -1 + i / 4;
      g.lineTo(u * length, -width * (1 - Math.abs(u)) ** 2);
    }
    for (let i = 7; i >= 0; i--) {
      const u = -1 + i / 4;
      g.lineTo(u * length, width * (1 - Math.abs(u)) ** 2);
    }
    g.closePath();
    g.fill();
    g.restore();
  }
  for (const angle of [0, Math.PI / 2]) {
    shaft(unit * 2.45, 4.2, angle, p.inner, p.accent, 0.14);
    shaft(unit * 2.45, 1.32, angle, "#ffffff", p.inner, 0.72);
  }
  for (const angle of [Math.PI / 4, Math.PI * 0.75]) {
    shaft(unit * 2.45 * 0.62, 2.856, angle, p.inner, p.accent, 0.065);
    shaft(unit * 2.45 * 0.62, 0.95, angle, p.core, p.accent, 0.38);
  }
  g.strokeStyle = alpha("#ffffff", 0.42);
  g.lineWidth = 1;
  g.beginPath();
  g.arc(0, 0, unit * 1.005, 0, tau);
  g.stroke();
  // Pre-render a periodic set of moving radial segments; drawing is one stamp.
  const flux: HTMLCanvasElement[] = [];
  for (let frame = 0; frame < frames; frame++) {
    const [image, c] = surface();
    c.lineCap = "round";
    for (let i = 0; i < 32; i++) {
      const angle =
        (i / 32) * tau + (hash(i * 3.1 + 1) - 0.5) * (tau / 32) * 0.72;
      const span = 0.28 + hash(i * 23.1 + 5) * 0.24;
      const speed = hash(i * 11.7 + 3) < 0.5 ? 1 : 2;
      const phase = fract(hash(i * 17.9 + 4) + (frame / frames) * speed);
      const head = phase * (1 + span);
      const tail = head - span;
      const lo = clamp(tail, 0, 1);
      const hi = clamp(head, 0, 1);
      if (hi - lo < 0.04) continue;
      const r0 = unit * (1.03 + lo * 1.32);
      const r1 = unit * (1.03 + hi * 1.32);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const opacity =
        (0.22 + hash(i * 29.3 + 6) * 0.26) *
        (0.35 + 0.65 * Math.sin((lo + hi) * 0.5 * Math.PI));
      const color = hash(i * 37.7 + 7) > 0.45 ? p.accent : p.inner;
      const grad = c.createLinearGradient(
        cos * r0,
        sin * r0,
        cos * r1,
        sin * r1,
      );
      grad.addColorStop(0, alpha(color, 0));
      grad.addColorStop(0.38, alpha(color, opacity));
      grad.addColorStop(0.65, alpha(color, opacity * 0.85));
      grad.addColorStop(1, alpha(color, 0));
      c.strokeStyle = grad;
      c.lineWidth = 0.5 + hash(i * 7.3 + 2) * 0.6;
      c.beginPath();
      c.moveTo(cos * r0, sin * r0);
      c.lineTo(cos * r1, sin * r1);
      c.stroke();
    }
    flux.push(image);
  }
  const time = (t: number) => (Number.isFinite(t) ? t : 0);
  return {
    extent,
    drawWorld(ctx, x, y, radius) {
      if (valid(x, y, radius)) stamp(ctx, world, x, y, radius);
    },
    drawFx(ctx, x, y, radius, t) {
      if (!valid(x, y, radius)) return;
      const s = time(t);
      stamp(ctx, fx, x, y, radius);
      stamp(ctx, a, x, y, radius, s * 0.075);
      stamp(ctx, b, x, y, radius, -s * 0.115 + 1.1);
      stamp(ctx, limb, x, y, radius);
    },
    drawLfx(ctx, x, y, radius, t) {
      if (!valid(x, y, radius)) return;
      const s = time(t);
      stamp(ctx, flux[Math.floor(fract(s * 0.2) * frames)], x, y, radius);
      stamp(ctx, glare, x, y, radius, 0.008 * Math.sin(s * 1.1));
    },
  };
}
