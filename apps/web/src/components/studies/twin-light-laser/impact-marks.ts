function surface(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Impact study requires Canvas 2D");
  return ctx;
}

function glow(core: string, fringe: string) {
  const ctx = surface(128);
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, core);
  gradient.addColorStop(0.09, fringe);
  gradient.addColorStop(0.35, `${fringe}55`);
  gradient.addColorStop(1, `${fringe}00`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return ctx.canvas;
}

type Random = () => number;
const size = 256;

// Prepare a single turbulent density field. The browser interpolates
// the octaves. Only the initial conversion to an alpha mask reads pixels.
function density(random: Random) {
  const ctx = surface(size);
  const octave = surface(size);
  ctx.globalCompositeOperation = "lighter";
  let weight = 0.42;
  for (let n = 5; n < size; n *= 2) {
    for (let i = 0; i < n * n; i++) {
      octave.globalAlpha = random();
      octave.fillStyle = "white";
      octave.fillRect(i % n, Math.floor(i / n), 1, 1);
    }
    ctx.globalAlpha = weight;
    ctx.drawImage(octave.canvas, 0, 0, n, n, 0, 0, size, size);
    octave.clearRect(0, 0, size, size);
    weight *= 0.6;
  }
  const pixels = ctx.getImageData(0, 0, size, size);
  const data = pixels.data;
  for (let i = 3; i < data.length; i += 4) data[i] = (data[i] - 95) * 4;
  ctx.putImageData(pixels, 0, 0);
  return ctx.canvas;
}

// A static source with holes and a hot lip. As it moves, the holes
// expose earlier emissions on the shared surface.
export function cloud(random: Random, colour: string, edge: string) {
  const mask = density(random);
  const ctx = surface(size);
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, edge);
  gradient.addColorStop(0.4, colour);
  gradient.addColorStop(1, `${colour}00`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0);
  ctx.globalCompositeOperation = "destination-out";
  ctx.globalAlpha = 0.7;
  ctx.drawImage(mask, 9, -12);
  return ctx.canvas;
}

// Each point occupies a fixed fraction of the fan's reach. Scaling the
// source separates fast and slow droplets. FX supplies their wakes.
export function spraySource(grit: number, beads: number, side: number) {
  const marks = impactMarks();
  const ctx = surface(384);
  ctx.globalAlpha = grit / 100;
  ctx.drawImage(side > 0 ? marks.grit : marks.chips, 0, 0, 384, 384);
  // Keep the persistent grit dim and coppery. The live chips provide
  // the white edges without adding them to every exposure.
  ctx.globalAlpha = 0.85;
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "#be490e";
  ctx.fillRect(0, 0, 384, 384);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  for (let i = side > 0 ? 0 : 1; i < beads; i += 2) {
    const distance = 130 + ((i * 137 + 59) % 234);
    const y = 192 + Math.sin(i * 37 + side) * distance * 0.38;
    ctx.drawImage(
      i % 3 ? marks.gold : marks.blue,
      384 - distance - 17,
      y - 15,
      34,
      30,
    );
    ctx.fillStyle = "#fffbe4";
    ctx.fillRect(384 - distance - 4, y - 2, 8, 4);
  }
  return ctx.canvas;
}

function filings(random: Random) {
  const ctx = surface(512);
  ctx.translate(512, 256);
  for (let i = 0; i < 1150; i++) {
    const r = 28 + random() ** 1.4 * 468;
    const spread = (random() + random() - 1) * 0.55;
    const k = random() ** 7;
    const w = 1.2 + random() * 3 + k * 13;
    const h = 0.7 + k * 4;
    ctx.save();
    ctx.rotate(spread);
    ctx.translate(-r, 0);
    ctx.fillStyle = "#ffae633d";
    ctx.fillRect(0, 0, w * 2.7, h * 0.6);
    ctx.rotate((random() - 0.5) * k * 2.8);
    ctx.fillStyle = k > 0.45 ? "#151324" : "#ff9737";
    ctx.fillRect(0, -h / 2, w, h);
    ctx.fillStyle = i % 5 ? "#fff0bb" : "#affaff";
    ctx.fillRect(0, -h / 2, w * 0.78, Math.max(1, h * 0.34));
    ctx.restore();
  }
  return ctx.canvas;
}

function discharge(random: Random) {
  const ctx = surface(256);
  const path = new Path2D();
  function fork(x: number, y: number, u: number, v: number, depth: number) {
    if (depth === 0) {
      path.moveTo(x, y);
      path.lineTo(u, v);
      return;
    }
    const offset = (random() - 0.5) * 0.51;
    const a = (x + u) / 2 + (v - y) * offset;
    const b = (y + v) / 2 - (u - x) * offset;
    fork(x, y, a, b, depth - 1);
    fork(a, b, u, v, depth - 1);
    if (depth >= 3 && random() < 0.39)
      fork(a, b, a + (v - y) * 0.37, b + (v - y) * 0.18, depth - 2);
  }
  fork(128, 0, 128, 256, 7);
  for (const [width, colour] of [
    [16, "#521bff40"],
    [6, "#995aff94"],
    [2, "#f7ffff"],
  ] as const) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
  return ctx.canvas;
}

// Stretch the same folded edge back towards the plate. Where the
// pleats overlap, additive blending lights the fold from the inside.
function curtain() {
  const ctx = surface(512);
  const bead = glow("#ffffff", "#adacff");
  ctx.globalCompositeOperation = "lighter";
  const rim = new Path2D();
  for (let i = 0; i <= 640; i++) {
    const t = i / 640;
    const wave =
      Math.sin(23 * t) + 0.43 * Math.sin(61 * t) + 0.18 * Math.cos(105 * t);
    const depth = (0.42 + 0.58 * Math.sin(Math.PI * t)) * (343 + wave * 71);
    const x = 512 - depth;
    const y = 256 + depth * (t - 0.5) * 1.25;
    rim.lineTo(x, y);
    ctx.strokeStyle = "#814eff25";
    ctx.beginPath();
    ctx.moveTo(512, 256);
    ctx.quadraticCurveTo(395, 256 + (y - 256) * 0.16, x, y);
    ctx.stroke();
    if (i % 41 === 0) ctx.drawImage(bead, x - 10, y - 10, 20, 20);
  }
  ctx.strokeStyle = "#967aff66";
  ctx.lineWidth = 9;
  ctx.stroke(rim);
  ctx.strokeStyle = "#e1edff";
  ctx.lineWidth = 2;
  ctx.stroke(rim);
  return ctx.canvas;
}

function prepare() {
  let seed = 41;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  return {
    blue: glow("#ffffff", "#347fff"),
    gold: glow("#fffde2", "#ff8320"),
    grit: filings(random),
    chips: filings(random),
    gas: [
      cloud(random, "#ff7207", "#ffed56"),
      cloud(random, "#ff5808", "#ffdc38"),
    ],
    dust: cloud(random, "#234fd7", "#90edff"),
    arcs: [discharge(random), discharge(random), discharge(random)],
    ray: pulseMark(),
    curtain: curtain(),
  };
}
let cached: ReturnType<typeof prepare> | undefined;
export function impactMarks() {
  cached ??= prepare();
  return cached;
}

// The blue trace from 02.4, available without preparing any ejecta.
export function pulseMark() {
  const ray = surface(256);
  const beam = ray.createLinearGradient(0, 0, 0, 256);
  for (const [stop, colour] of [
    [0, "#102cff00"],
    [0.32, "#1247f575"],
    [0.45, "#208dff"],
    [0.48, "#dafdff"],
    [0.52, "#ffffff"],
    [0.55, "#208dff"],
    [0.68, "#1247f575"],
    [1, "#102cff00"],
  ] as const)
    beam.addColorStop(stop, colour);
  ray.fillStyle = beam;
  ray.fillRect(0, 0, 256, 256);
  return ray.canvas;
}
