export const forms = [
  "Overexposure",
  "Solarisation",
  "Compression",
  "Interference",
  "Caustics",
];
export const peak = 6;
export const duration = 36;
const size = 512;
const half = size / 2;

function canvas() {
  const surface = document.createElement("canvas");
  surface.width = surface.height = size;
  const ctx = surface.getContext("2d");
  if (!ctx) throw new Error("Hard light requires Canvas 2D");
  return ctx;
}

// Prepare one tile of warped cell boundaries. The dark shoulder and bright
// thread are opposite sides of the same narrow reflection.
function caustics(ctx: CanvasRenderingContext2D) {
  const seeds = Array.from(
    { length: 42 },
    (_, i) =>
      [
        ((i % 7) + 0.5 + 0.36 * Math.sin(i * 42)) / 7,
        (Math.floor(i / 7) + 0.5 + 0.4 * Math.cos(i * 17)) / 6,
      ] as const,
  );
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) / size,
      y = Math.floor(i / size) / size;
    const u = x + 0.031 * Math.sin(22 * y + 4 * x);
    const v = y + 0.027 * Math.sin(19 * x - 7 * y);
    let first = Infinity,
      second = Infinity;
    for (const [a, b] of seeds) {
      const d = (u - a) ** 2 + (v - b) ** 2;
      if (d < first) {
        second = first;
        first = d;
      } else if (d < second) second = d;
    }
    const edge = (Math.sqrt(second) - Math.sqrt(first)) * 90;
    const line = Math.exp(-edge * edge);
    const p = i * 4;
    image.data[p] = 26 + 229 * line;
    image.data[p + 1] = 48 + 260 * Math.exp(-edge * edge * 0.42);
    image.data[p + 2] = 130 + 180 * Math.exp(-edge * edge * 0.16);
    image.data[p + 3] =
      255 * Math.max(0, 1 - 2 * Math.hypot(x - 0.5, y - 0.5)) ** 0.65;
  }
  ctx.putImageData(image, 0, 0);
}

const stamps = new Map<string, HTMLCanvasElement>();
function prepare(form: string) {
  const cached = stamps.get(form);
  if (cached) return cached;
  const ctx = canvas();
  if (form === "Caustics") caustics(ctx);
  else {
    ctx.translate(half, half);
    ctx.scale(half, half);
    const arc = form === "Compression";
    if (arc) ctx.translate(-0.74, 0);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    function stops(...pairs: [number, string][]) {
      for (const [at, color] of pairs) gradient.addColorStop(at, color);
    }
    switch (form) {
      case "Overexposure":
        stops(
          [0, "white"],
          [0.09, "white"],
          [0.26, "#bdeaff"],
          [0.55, "#8395acaa"],
          [1, "#80808000"],
        );
        break;
      case "Solarisation":
        stops(
          [0, "white"],
          [0.07, "#edffff"],
          [0.18, "#699eff"],
          [0.24, "#16119b"],
          [0.46, "#100e70"],
          [0.8, "#49548b88"],
          [1, "#80808000"],
        );
        break;
      case "Compression":
        stops(
          [0, "#80808000"],
          [0.48, "#42569800"],
          [0.64, "#0b1546"],
          [0.72, "#080923"],
          [0.745, "#f6ffff"],
          [0.78, "#a0ddff"],
          [0.89, "#737aaf55"],
          [1, "#80808000"],
        );
        break;
      case "Interference":
        stops(
          [0, "#fcffff"],
          [0.12, "#302486"],
          [0.21, "#76bbff"],
          [0.25, "#d4ffff"],
          [0.29, "#181159"],
          [0.43, "#5742ab"],
          [0.48, "#8acaff"],
          [0.52, "#271864"],
          [0.68, "#604eacaa"],
          [0.72, "#84caffe0"],
          [0.76, "#14165499"],
          [1, "#80808000"],
        );
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    if (arc) {
      ctx.translate(0.74, 0);
      const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      fade.addColorStop(0, "black");
      fade.addColorStop(1, "transparent");
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = fade;
      ctx.fillRect(-1, -1, 2, 2);
    }
  }
  stamps.set(form, ctx.canvas);
  return ctx.canvas;
}

// Prepare once per form. Values below halfway can only darken the backdrop.
export function stamp(form: string, limit: boolean) {
  const full = prepare(form);
  if (!limit) return full;
  const key = `${form}-limited`;
  const cached = stamps.get(key);
  if (cached) return cached;
  const ctx = canvas();
  ctx.drawImage(full, 0, 0);
  const pixels = ctx.getImageData(0, 0, size, size);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    for (let c = i; c < i + 3; c++) data[c] = Math.min(127, data[c]);
  }
  ctx.putImageData(pixels, 0, 0);
  stamps.set(key, ctx.canvas);
  return ctx.canvas;
}

export function paint(
  ctx: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  travel: boolean,
  tick: number,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
) {
  const t = (tick - peak) / 18;
  if (t < 0 || t >= 1) return;
  const r = radius * (1 + t);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angle * Math.PI) / 180);
  if (travel) ctx.translate(radius * t, 0);
  ctx.globalAlpha = (opacity / 100) * (1 - t) ** 1.5;
  ctx.drawImage(image, -r, -r, 2 * r, 2 * r);
  ctx.restore();
}
