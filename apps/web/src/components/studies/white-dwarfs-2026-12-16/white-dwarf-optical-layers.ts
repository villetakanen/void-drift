import type { WhiteDwarfPalette } from "./white-dwarf-profile";

export type OpticalLayerId =
  | "blazing-limb"
  | "scatter-veil"
  | "asymmetric-corona"
  | "optical-glare"
  | "uv-flux"
  | "wavefront-rings"
  | "tidal-haze";

export type WavefrontDirection = "inward" | "outward";

export interface OpticalLayerMeta {
  id: OpticalLayerId;
  label: string;
  passes: string;
}

export const OPTICAL_LAYERS: readonly OpticalLayerMeta[] = [
  { id: "blazing-limb", label: "1 · Blazing limb", passes: "W · FX" },
  { id: "scatter-veil", label: "2 · Deep scatter veil", passes: "FX" },
  { id: "asymmetric-corona", label: "3 · Asymmetric corona", passes: "FX" },
  { id: "optical-glare", label: "4 · Optical glare", passes: "LFX" },
  { id: "uv-flux", label: "5 · UV / X-ray flux", passes: "LFX" },
  { id: "wavefront-rings", label: "6 · Wavefront rings", passes: "LFX" },
  {
    id: "tidal-haze",
    label: "7 · Tidal dust & lensing",
    passes: "W · FX · LFX",
  },
] as const;

export type OpticalLayerFlags = Record<OpticalLayerId, boolean>;

export const DEFAULT_OPTICAL_LAYERS: OpticalLayerFlags = {
  "blazing-limb": true,
  "scatter-veil": true,
  "asymmetric-corona": true,
  "optical-glare": true,
  "uv-flux": false,
  "wavefront-rings": false,
  "tidal-haze": false,
};

export interface ComposedWhiteDwarfOptions {
  x: number;
  y: number;
  radius: number;
  palette: WhiteDwarfPalette;
  timeSec: number;
  layers: Readonly<OpticalLayerFlags>;
  wavefrontDirection?: WavefrontDirection;
  haloScale?: number;
  hazardReach?: number;
  collectionReach?: number;
}

interface NormalizedOptions {
  x: number;
  y: number;
  radius: number;
  palette: WhiteDwarfPalette;
  timeSec: number;
  layers: Readonly<OpticalLayerFlags>;
  wavefrontDirection: WavefrontDirection;
  haloScale: number;
  hazardReach: number;
  collectionReach: number;
}

interface UvRaySpec {
  angle: number;
  width: number;
  speed: number;
  phase0: number;
  segSpan: number;
  peakAlpha: number;
  useAccent: boolean;
}

interface TidalFilamentSpec {
  radialFrac: number;
  phase0: number;
  arcSpan: number;
  alpha: number;
  width: number;
  useAccent: boolean;
}

interface CoronaLobe {
  center: number;
  width: number;
  amp: number;
}

const TAU = Math.PI * 2;
const TIDAL_TILT = -0.28;
const TIDAL_PITCH = 0.28;
const CORONA_SCRATCH_SIZE = 256;

let coronaScratchCanvas: HTMLCanvasElement | null = null;
let coronaScratchCtx: CanvasRenderingContext2D | null = null;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function fract(value: number): number {
  return value - Math.floor(value);
}

function hash11(seed: number): number {
  return fract(Math.sin(seed * 127.1 + 311.7) * 43758.5453123);
}

function parseColorChannels(color: string): [number, number, number] {
  const trimmed = color.trim();
  if (trimmed.startsWith("#")) {
    if (trimmed.length === 4 || trimmed.length === 5) {
      const r = Number.parseInt(trimmed[1] + trimmed[1], 16);
      const g = Number.parseInt(trimmed[2] + trimmed[2], 16);
      const b = Number.parseInt(trimmed[3] + trimmed[3], 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)];
      }
    } else if (trimmed.length >= 7) {
      const r = Number.parseInt(trimmed.slice(1, 3), 16);
      const g = Number.parseInt(trimmed.slice(3, 5), 16);
      const b = Number.parseInt(trimmed.slice(5, 7), 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)];
      }
    }
  } else if (trimmed.startsWith("rgb")) {
    const match = trimmed.match(
      /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/,
    );
    if (match) {
      const r = Math.round(Number.parseFloat(match[1]));
      const g = Math.round(Number.parseFloat(match[2]));
      const b = Math.round(Number.parseFloat(match[3]));
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)];
      }
    }
  }
  return [255, 255, 255];
}

function toHex(r: number, g: number, b: number): string {
  const cr = Math.round(clamp(r, 0, 255))
    .toString(16)
    .padStart(2, "0");
  const cg = Math.round(clamp(g, 0, 255))
    .toString(16)
    .padStart(2, "0");
  const cb = Math.round(clamp(b, 0, 255))
    .toString(16)
    .padStart(2, "0");
  return `#${cr}${cg}${cb}`;
}

function mixHex(from: string, to: string, ratio: number): string {
  const t = clamp(ratio, 0, 1);
  const [r0, g0, b0] = parseColorChannels(from);
  const [r1, g1, b1] = parseColorChannels(to);
  return toHex(r0 + (r1 - r0) * t, g0 + (g1 - g0) * t, b0 + (b1 - b0) * t);
}

function withAlpha(color: string, alpha: number): string {
  const [r, g, b] = parseColorChannels(color);
  const a = clamp(alpha, 0, 1).toFixed(4);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function normalizeOptions(
  opts: ComposedWhiteDwarfOptions,
): NormalizedOptions | null {
  if (
    !Number.isFinite(opts.x) ||
    !Number.isFinite(opts.y) ||
    !Number.isFinite(opts.radius) ||
    opts.radius <= 0
  ) {
    return null;
  }
  const radius = opts.radius;
  const haloScale =
    opts.haloScale !== undefined && Number.isFinite(opts.haloScale)
      ? Math.max(0, opts.haloScale)
      : 1;
  const hazardReach =
    opts.hazardReach !== undefined &&
    Number.isFinite(opts.hazardReach) &&
    opts.hazardReach > 0
      ? opts.hazardReach
      : radius * 2.1;
  const collectionReach =
    opts.collectionReach !== undefined &&
    Number.isFinite(opts.collectionReach) &&
    opts.collectionReach > 0
      ? opts.collectionReach
      : radius * 2.5;

  return {
    x: opts.x,
    y: opts.y,
    radius,
    palette: opts.palette,
    timeSec: Number.isFinite(opts.timeSec) ? opts.timeSec : 0,
    layers: opts.layers,
    wavefrontDirection: opts.wavefrontDirection ?? "inward",
    haloScale,
    hazardReach,
    collectionReach,
  };
}

const UV_RAYS: readonly UvRaySpec[] = Array.from({ length: 32 }, (_, i) => {
  const jitter = (hash11(i * 3.1 + 1) - 0.5) * (TAU / 32) * 0.72;
  return {
    angle: (i / 32) * TAU + jitter,
    width: 0.5 + hash11(i * 7.3 + 2) * 0.6,
    speed: 0.18 + hash11(i * 11.7 + 3) * 0.28,
    phase0: hash11(i * 17.9 + 4),
    segSpan: 0.28 + hash11(i * 23.1 + 5) * 0.24,
    peakAlpha: 0.22 + hash11(i * 29.3 + 6) * 0.26,
    useAccent: hash11(i * 37.7 + 7) > 0.45,
  };
});

const TIDAL_FILAMENTS: readonly TidalFilamentSpec[] = Array.from(
  { length: 14 },
  (_, i) => {
    const radialFrac = 0.06 + (i / 13) * 0.86;
    return {
      radialFrac,
      phase0: hash11(i * 19.3 + 2.7),
      arcSpan: 0.48 + hash11(i * 31.7 + 5.1) * 0.85,
      alpha: 0.12 + (1 - radialFrac) * 0.14 + hash11(i * 41.3 + 8.9) * 0.02,
      width: 0.6 + (1 - radialFrac) * 0.6 + hash11(i * 53.1 + 1.3) * 0.1,
      useAccent: hash11(i * 61.9 + 4.4) > 0.52,
    };
  },
);

function getCoronaScratch(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (coronaScratchCanvas && coronaScratchCtx) {
    return { canvas: coronaScratchCanvas, ctx: coronaScratchCtx };
  }
  if (typeof document === "undefined") {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = CORONA_SCRATCH_SIZE;
  canvas.height = CORONA_SCRATCH_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  coronaScratchCanvas = canvas;
  coronaScratchCtx = ctx;
  return { canvas, ctx };
}

function tidalBounds(
  radius: number,
  haloScale: number,
): { innerR: number; outerR: number } {
  const innerR = radius * 1.12;
  const outerR = Math.max(innerR + 4, radius * (1 + 1.15 * haloScale));
  return { innerR, outerR };
}

function drawWorldBaseSphere(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  palette: WhiteDwarfPalette,
  blazingLimb: boolean,
): void {
  if (!blazingLimb) {
    const grad = ctx.createRadialGradient(
      x - radius * 0.12,
      y - radius * 0.12,
      radius * 0.06,
      x,
      y,
      radius,
    );
    grad.addColorStop(0, mixHex(palette.core, palette.core, 0));
    grad.addColorStop(0.82, mixHex(palette.core, palette.core, 0));
    grad.addColorStop(0.94, mixHex(palette.core, palette.coronaInner, 0.45));
    grad.addColorStop(1, mixHex(palette.coronaInner, palette.coronaInner, 0));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
    return;
  }

  // Overexposed white-hot centre rolling cleanly into razor-thin chromosphere limb.
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.78, "#ffffff");
  grad.addColorStop(0.9, mixHex("#ffffff", palette.core, 0.5));
  grad.addColorStop(0.96, mixHex(palette.coronaInner, palette.coronaInner, 0));
  grad.addColorStop(1, mixHex(palette.coronaInner, palette.coronaOuter, 0.2));

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();

  // Delicate two-pass core + soft inner halo hugging the geometric limb.
  const limbRadius = Math.max(0.5, radius - 0.7);
  ctx.strokeStyle = withAlpha(palette.coronaInner, 0.22);
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.arc(x, y, limbRadius, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = withAlpha(
    mixHex("#ffffff", palette.coronaInner, 0.35),
    0.85,
  );
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, limbRadius, 0, TAU);
  ctx.stroke();
}

function drawTidalHazeWorldBack(
  ctx: CanvasRenderingContext2D,
  opts: NormalizedOptions,
): void {
  const { x, y, radius, palette, haloScale } = opts;

  // Subtle dark-void gravitational contrast rim outside the limb, beneath the sphere.
  const contrastWidth = clamp(radius * 0.032, 2.5, 4.8);
  ctx.strokeStyle = "rgba(5, 8, 18, 0.45)";
  ctx.lineWidth = contrastWidth;
  ctx.beginPath();
  ctx.arc(x, y, radius + contrastWidth * 0.38, 0, TAU);
  ctx.stroke();

  const { innerR, outerR } = tidalBounds(radius, haloScale);
  if (outerR <= innerR + 1) return;

  // Back half (pi -> 2*pi) of translucent, multi-band backlit dust haze behind the sphere.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(TIDAL_TILT);
  ctx.scale(1, TIDAL_PITCH);

  const haze = ctx.createRadialGradient(0, 0, innerR, 0, 0, outerR);
  const dustMid = mixHex(palette.coronaInner, palette.coronaOuter, 0.55);
  const dustOuter = mixHex(palette.coronaOuter, palette.accent, 0.3);
  haze.addColorStop(0, withAlpha(palette.coronaInner, 0.06));
  haze.addColorStop(0.14, withAlpha(palette.coronaInner, 0.14));
  haze.addColorStop(0.32, withAlpha(dustMid, 0.085));
  haze.addColorStop(0.5, withAlpha(dustMid, 0.11));
  haze.addColorStop(0.72, withAlpha(dustOuter, 0.065));
  haze.addColorStop(1, withAlpha(dustOuter, 0));

  ctx.fillStyle = haze;
  ctx.beginPath();
  ctx.arc(0, 0, outerR, Math.PI, TAU, false);
  ctx.arc(0, 0, innerR, TAU, Math.PI, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBlazingLimbFx(
  ctx: CanvasRenderingContext2D,
  opts: NormalizedOptions,
): void {
  const { x, y, radius, palette, haloScale } = opts;
  const inner = radius * 0.84;
  const outer = Math.max(inner + 1, radius * (1 + 0.28 * haloScale));
  const limbT = clamp((radius - inner) / (outer - inner), 0.12, 0.85);

  const bloom = ctx.createRadialGradient(x, y, inner, x, y, outer);
  bloom.addColorStop(0, withAlpha("#ffffff", 0.52));
  bloom.addColorStop(
    limbT * 0.82,
    withAlpha(mixHex("#ffffff", palette.coronaInner, 0.4), 0.42),
  );
  bloom.addColorStop(limbT, withAlpha(palette.coronaInner, 0.34));
  bloom.addColorStop(
    limbT + (1 - limbT) * 0.52,
    withAlpha(palette.coronaOuter, 0.11),
  );
  bloom.addColorStop(1, withAlpha(palette.coronaOuter, 0));

  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(x, y, outer, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = withAlpha(palette.core, 0.36);
  ctx.lineWidth = clamp(radius * 0.016, 1.3, 2.4);
  ctx.beginPath();
  ctx.arc(x, y, radius * 1.005, 0, TAU);
  ctx.stroke();
}

function drawScatterVeilFx(
  ctx: CanvasRenderingContext2D,
  opts: NormalizedOptions,
): void {
  const { x, y, radius, palette, haloScale, collectionReach } = opts;
  const inner = radius * 0.6;
  const outer = Math.max(
    radius * (1 + 2.1 * haloScale),
    collectionReach * haloScale,
  );
  if (outer <= inner + 1) return;

  const limbT = clamp((radius - inner) / (outer - inner), 0.02, 0.45);
  const veil = ctx.createRadialGradient(x, y, inner, x, y, outer);
  veil.addColorStop(0, withAlpha(palette.coronaInner, 0.13));
  veil.addColorStop(limbT, withAlpha(palette.coronaInner, 0.16));
  veil.addColorStop(
    limbT + (1 - limbT) * 0.3,
    withAlpha(mixHex(palette.coronaInner, palette.coronaOuter, 0.55), 0.075),
  );
  veil.addColorStop(
    limbT + (1 - limbT) * 0.6,
    withAlpha(palette.coronaOuter, 0.032),
  );
  veil.addColorStop(
    limbT + (1 - limbT) * 0.82,
    withAlpha(palette.coronaOuter, 0.012),
  );
  veil.addColorStop(1, withAlpha(palette.coronaOuter, 0));

  ctx.fillStyle = veil;
  ctx.beginPath();
  ctx.arc(x, y, outer, 0, TAU);
  ctx.fill();
}

function angularDelta(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

function drawMaskedConicCoronaLayer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  inner: number,
  outer: number,
  startAngle: number,
  stopCount: number,
  lobes: readonly CoronaLobe[],
  baseColor: string,
  lobeColor: string,
  minAlpha: number,
  maxAlpha: number,
  breathePhase: number,
): void {
  if (outer <= inner + 1) return;
  const scratch = getCoronaScratch();
  if (!scratch) return;

  const sCtx = scratch.ctx;
  const size = CORONA_SCRATCH_SIZE;
  const mid = size * 0.5;
  const innerFrac = clamp(inner / outer, 0.05, 0.92);
  const limbFrac = clamp(radius / outer, innerFrac, 0.95);

  sCtx.save();
  sCtx.clearRect(0, 0, size, size);

  const conic = sCtx.createConicGradient(startAngle, mid, mid);
  for (let i = 0; i <= stopCount; i++) {
    const frac = i / stopCount;
    const theta = frac * TAU;
    let lobeEnergy = 0;
    for (let k = 0; k < lobes.length; k++) {
      const lobe = lobes[k];
      const d = angularDelta(theta, lobe.center);
      lobeEnergy += lobe.amp * Math.exp(-((d / lobe.width) ** 2));
    }
    const breathe = 0.9 + 0.1 * Math.sin(breathePhase + theta * 2);
    const weight = clamp(lobeEnergy * breathe, 0, 1);
    const alpha = minAlpha + (maxAlpha - minAlpha) * weight;
    const color = mixHex(baseColor, lobeColor, weight * 0.75);
    conic.addColorStop(frac, withAlpha(color, alpha));
  }

  sCtx.fillStyle = conic;
  sCtx.fillRect(0, 0, size, size);

  // Mask cleanly with radial gradient so inner edge dissolves into limb and outer fades to 0.
  sCtx.globalCompositeOperation = "destination-in";
  const mask = sCtx.createRadialGradient(mid, mid, 0, mid, mid, mid);
  mask.addColorStop(0, "rgba(255, 255, 255, 0)");
  mask.addColorStop(innerFrac * 0.92, "rgba(255, 255, 255, 0)");
  mask.addColorStop(limbFrac, "rgba(255, 255, 255, 1)");
  mask.addColorStop(
    limbFrac + (1 - limbFrac) * 0.42,
    "rgba(255, 255, 255, 0.56)",
  );
  mask.addColorStop(
    limbFrac + (1 - limbFrac) * 0.76,
    "rgba(255, 255, 255, 0.18)",
  );
  mask.addColorStop(1, "rgba(255, 255, 255, 0)");

  sCtx.fillStyle = mask;
  sCtx.fillRect(0, 0, size, size);
  sCtx.restore();

  ctx.drawImage(scratch.canvas, x - outer, y - outer, outer * 2, outer * 2);
}

function drawAsymmetricCoronaFx(
  ctx: CanvasRenderingContext2D,
  opts: NormalizedOptions,
): void {
  const { x, y, radius, palette, timeSec, haloScale } = opts;

  const outerA = radius * (1 + 0.95 * haloScale);
  drawMaskedConicCoronaLayer(
    ctx,
    x,
    y,
    radius,
    radius * 0.92,
    outerA,
    timeSec * 0.075,
    44,
    [
      { center: 0.55, width: 0.72, amp: 0.92 },
      { center: 2.75, width: 0.58, amp: 0.74 },
      { center: 4.65, width: 0.85, amp: 0.62 },
    ],
    palette.coronaOuter,
    palette.coronaInner,
    0.025,
    0.19,
    timeSec * 0.6,
  );

  const outerB = radius * (1 + 0.58 * haloScale);
  drawMaskedConicCoronaLayer(
    ctx,
    x,
    y,
    radius,
    radius * 0.96,
    outerB,
    -timeSec * 0.115 + 1.1,
    40,
    [
      { center: 1.25, width: 0.64, amp: 0.88 },
      { center: 3.9, width: 0.7, amp: 0.95 },
    ],
    palette.coronaInner,
    palette.accent,
    0.02,
    0.18,
    -timeSec * 0.8 + 1.4,
  );
}

function drawTidalHazeFx(
  ctx: CanvasRenderingContext2D,
  opts: NormalizedOptions,
): void {
  const { x, y, radius, palette, haloScale } = opts;
  const { innerR, outerR } = tidalBounds(radius, haloScale);
  if (outerR <= innerR + 1) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(TIDAL_TILT);

  // Soft scorch glare along the inner dust edge near both limb tangents.
  const tangentOffset = radius * 1.07;
  const tangentGlowR = radius * (0.42 + 0.22 * haloScale);
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(side * tangentOffset, 0);
    ctx.scale(1.15, 0.52);
    const scorch = ctx.createRadialGradient(0, 0, 0, 0, 0, tangentGlowR);
    scorch.addColorStop(0, withAlpha(palette.coronaInner, 0.19));
    scorch.addColorStop(0.42, withAlpha(palette.accent, 0.12));
    scorch.addColorStop(1, withAlpha(palette.coronaOuter, 0));
    ctx.fillStyle = scorch;
    ctx.beginPath();
    ctx.arc(0, 0, tangentGlowR, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // Subtle backlit equatorial glow hugging the inner dust belt.
  const beltOuter = innerR + (outerR - innerR) * 0.48;
  ctx.scale(1, TIDAL_PITCH);
  const beltGlow = ctx.createRadialGradient(
    0,
    0,
    innerR * 0.94,
    0,
    0,
    beltOuter,
  );
  beltGlow.addColorStop(0, withAlpha(palette.coronaInner, 0.14));
  beltGlow.addColorStop(0.45, withAlpha(palette.coronaOuter, 0.06));
  beltGlow.addColorStop(1, withAlpha(palette.coronaOuter, 0));
  ctx.fillStyle = beltGlow;
  ctx.beginPath();
  ctx.arc(0, 0, beltOuter, 0, TAU);
  ctx.arc(0, 0, innerR * 0.94, TAU, 0, true);
  ctx.fill();

  ctx.restore();
}

function drawTaperedLightShaft(
  ctx: CanvasRenderingContext2D,
  length: number,
  halfWidth: number,
  angle: number,
  coreColor: string,
  tipColor: string,
  alpha: number,
): void {
  if (length <= 1 || halfWidth <= 0.05 || alpha <= 0.002) return;

  ctx.save();
  ctx.rotate(angle);

  const grad = ctx.createLinearGradient(-length, 0, length, 0);
  grad.addColorStop(0, withAlpha(tipColor, 0));
  grad.addColorStop(0.18, withAlpha(tipColor, alpha * 0.16));
  grad.addColorStop(0.36, withAlpha(tipColor, alpha * 0.52));
  grad.addColorStop(0.5, withAlpha(coreColor, alpha));
  grad.addColorStop(0.64, withAlpha(tipColor, alpha * 0.52));
  grad.addColorStop(0.82, withAlpha(tipColor, alpha * 0.16));
  grad.addColorStop(1, withAlpha(tipColor, 0));

  // Smooth concave needle profile ((1 - |u|)^2) so shafts never form chunky diamond corners.
  const stations = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1] as const;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-length, 0);
  for (let i = 1; i < stations.length; i++) {
    const u = stations[i];
    const w = halfWidth * (1 - Math.abs(u)) ** 2;
    ctx.lineTo(u * length, -w);
  }
  for (let i = stations.length - 2; i >= 0; i--) {
    const u = stations[i];
    const w = halfWidth * (1 - Math.abs(u)) ** 2;
    ctx.lineTo(u * length, w);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawOpticalGlareLfx(
  ctx: CanvasRenderingContext2D,
  opts: NormalizedOptions,
): void {
  const { x, y, radius, palette, timeSec, haloScale } = opts;

  const primaryLen = radius * (1 + 1.45 * haloScale);
  const diagLen = primaryLen * 0.62;
  const coreHalfW = clamp(radius * 0.011, 1.0, 1.8);
  const auraHalfW = clamp(radius * 0.035, 3.0, 5.2);

  // Subtle +/-3% micro-scintillation and barely perceptible rotational shimmer.
  const scint = 1 + 0.03 * Math.sin(timeSec * 5.3) * Math.cos(timeSec * 2.1);
  const diagScint = 1 + 0.03 * Math.sin(timeSec * 6.7 + 1.2);
  const shimmerRot = 0.008 * Math.sin(timeSec * 1.1);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(shimmerRot);

  for (const angle of [0, Math.PI * 0.5] as const) {
    drawTaperedLightShaft(
      ctx,
      primaryLen,
      auraHalfW,
      angle,
      palette.coronaInner,
      palette.accent,
      0.14 * scint,
    );
    drawTaperedLightShaft(
      ctx,
      primaryLen,
      coreHalfW,
      angle,
      "#ffffff",
      palette.coronaInner,
      0.72 * scint,
    );
  }

  for (const angle of [Math.PI * 0.25, Math.PI * 0.75] as const) {
    drawTaperedLightShaft(
      ctx,
      diagLen,
      auraHalfW * 0.68,
      angle,
      palette.coronaInner,
      palette.accent,
      0.065 * diagScint,
    );
    drawTaperedLightShaft(
      ctx,
      diagLen,
      clamp(coreHalfW * 0.72, 0.75, 1.3),
      angle,
      palette.core,
      palette.accent,
      0.38 * diagScint,
    );
  }
  ctx.restore();

  // Ultra-fine blazing hot-spot highlight kissing the limb.
  ctx.strokeStyle = withAlpha("#ffffff", 0.42 * scint);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(x, y, radius * 1.005, 0, TAU);
  ctx.stroke();
}

function drawUvFluxLfx(
  ctx: CanvasRenderingContext2D,
  opts: NormalizedOptions,
): void {
  const { x, y, radius, palette, timeSec, haloScale, hazardReach } = opts;
  const startR = radius * 1.03;
  const endR = Math.max(
    radius * (1 + 1.35 * haloScale),
    hazardReach * haloScale,
  );
  const travel = endR - startR;
  if (travel <= 2) return;

  ctx.save();
  ctx.lineCap = "round";

  for (let i = 0; i < UV_RAYS.length; i++) {
    const ray = UV_RAYS[i];
    const p = fract(ray.phase0 + timeSec * ray.speed);
    const uHead = p * (1 + ray.segSpan);
    const uTail = uHead - ray.segSpan;
    const cTail = clamp(uTail, 0, 1);
    const cHead = clamp(uHead, 0, 1);
    if (cHead - cTail < 0.04) continue;

    const r0 = startR + cTail * travel;
    const r1 = startR + cHead * travel;
    const cosA = Math.cos(ray.angle);
    const sinA = Math.sin(ray.angle);
    const x0 = x + cosA * r0;
    const y0 = y + sinA * r0;
    const x1 = x + cosA * r1;
    const y1 = y + sinA * r1;

    const midFrac = clamp((cTail + cHead) * 0.5, 0, 1);
    const envelope = 0.35 + 0.65 * Math.sin(midFrac * Math.PI);
    const alpha = ray.peakAlpha * envelope;
    const color = ray.useAccent ? palette.accent : palette.coronaInner;

    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, withAlpha(color, 0));
    grad.addColorStop(0.38, withAlpha(color, alpha));
    grad.addColorStop(0.65, withAlpha(color, alpha * 0.85));
    grad.addColorStop(1, withAlpha(color, 0));

    ctx.strokeStyle = grad;
    ctx.lineWidth = ray.width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  ctx.restore();
}

function drawWavefrontRingsLfx(
  ctx: CanvasRenderingContext2D,
  opts: NormalizedOptions,
): void {
  const { x, y, radius, palette, timeSec, haloScale, wavefrontDirection } =
    opts;
  const innerR = radius * 1.04;
  const outerR = radius * (1 + 1.35 * haloScale);
  const span = outerR - innerR;
  if (span <= 1) return;

  const ringCount = 3;
  const cadence = 0.24;
  const tintAlt = mixHex(palette.coronaInner, palette.accent, 0.45);

  for (let i = 0; i < ringCount; i++) {
    const phase = fract(timeSec * cadence + i / ringCount);
    const isOutward = wavefrontDirection === "outward";
    const ringRadius = isOutward
      ? innerR + phase * span
      : outerR - phase * span;
    const alpha = isOutward
      ? Math.sin(phase * Math.PI) * (1 - phase) * 0.34
      : Math.sin(phase * Math.PI) * phase ** 0.6 * 0.38;
    if (alpha <= 0.002) continue;

    ctx.strokeStyle = withAlpha(
      i % 2 === 0 ? palette.coronaInner : tintAlt,
      alpha,
    );
    ctx.lineWidth = isOutward ? 0.7 + 0.5 * (1 - phase) : 0.7 + 0.5 * phase;
    ctx.beginPath();
    ctx.arc(x, y, ringRadius, 0, TAU);
    ctx.stroke();
  }
}

function drawTidalHazeLfxFront(
  ctx: CanvasRenderingContext2D,
  opts: NormalizedOptions,
): void {
  const { x, y, radius, palette, timeSec, haloScale } = opts;
  const { innerR, outerR } = tidalBounds(radius, haloScale);
  if (outerR <= innerR + 1) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(TIDAL_TILT);
  ctx.lineCap = "round";

  const minArc = 0.03;
  const maxArc = Math.PI - 0.03;

  for (let i = 0; i < TIDAL_FILAMENTS.length; i++) {
    const f = TIDAL_FILAMENTS[i];
    const r = innerR + f.radialFrac * (outerR - innerR);
    const omega = 0.26 * (innerR / r) ** 1.5;
    const center = fract(f.phase0 + (timeSec * omega) / TAU) * TAU;
    const halfSpan = f.arcSpan * 0.5;

    for (const shift of [-TAU, 0, TAU] as const) {
      const a0 = Math.max(minArc, center + shift - halfSpan);
      const a1 = Math.min(maxArc, center + shift + halfSpan);
      if (a1 - a0 < 0.06) continue;

      const x0 = Math.cos(a0) * r;
      const y0 = Math.sin(a0) * r * TIDAL_PITCH;
      const x1 = Math.cos(a1) * r;
      const y1 = Math.sin(a1) * r * TIDAL_PITCH;
      const tangentVis = Math.sin((a0 + a1) * 0.5);
      const alpha = f.alpha * (0.48 + 0.52 * tangentVis);
      const color = f.useAccent ? palette.accent : palette.coronaInner;

      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0, withAlpha(color, 0));
      grad.addColorStop(0.28, withAlpha(color, alpha));
      grad.addColorStop(0.72, withAlpha(color, alpha));
      grad.addColorStop(1, withAlpha(color, 0));

      ctx.strokeStyle = grad;
      ctx.lineWidth = f.width;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * TIDAL_PITCH, 0, a0, a1);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * World pass (`normal`): draws backlit tidal dust behind the sphere (when enabled),
 * followed by the solid physical white-dwarf sphere and optional blazing limb rim.
 */
export function drawComposedWhiteDwarfWorld(
  ctx: CanvasRenderingContext2D,
  opts: ComposedWhiteDwarfOptions,
): void {
  const norm = normalizeOptions(opts);
  if (!norm) return;

  ctx.save();
  if (norm.layers["tidal-haze"]) {
    drawTidalHazeWorldBack(ctx, norm);
  }
  drawWorldBaseSphere(
    ctx,
    norm.x,
    norm.y,
    norm.radius,
    norm.palette,
    Boolean(norm.layers["blazing-limb"]),
  );
  ctx.restore();
}

/**
 * FX pass (`screen` + derived CSS `blur(12px)` glow): draws enabled scatter veil,
 * counter-drifting conic corona, blazing limb bloom, and backlit tidal edge glare.
 */
export function drawComposedWhiteDwarfFx(
  ctx: CanvasRenderingContext2D,
  opts: ComposedWhiteDwarfOptions,
): void {
  const norm = normalizeOptions(opts);
  if (!norm) return;

  ctx.save();
  if (norm.layers["scatter-veil"]) {
    drawScatterVeilFx(ctx, norm);
  }
  if (norm.layers["asymmetric-corona"]) {
    drawAsymmetricCoronaFx(ctx, norm);
  }
  if (norm.layers["tidal-haze"]) {
    drawTidalHazeFx(ctx, norm);
  }
  if (norm.layers["blazing-limb"]) {
    drawBlazingLimbFx(ctx, norm);
  }
  ctx.restore();
}

/**
 * LFX pass (`hard-light`): draws enabled ionizing UV/X-ray flux, concentric
 * wavefronts, front-half tidal dust filaments, and restrained optical glare.
 */
export function drawComposedWhiteDwarfLfx(
  ctx: CanvasRenderingContext2D,
  opts: ComposedWhiteDwarfOptions,
): void {
  const norm = normalizeOptions(opts);
  if (!norm) return;

  ctx.save();
  if (norm.layers["uv-flux"]) {
    drawUvFluxLfx(ctx, norm);
  }
  if (norm.layers["wavefront-rings"]) {
    drawWavefrontRingsLfx(ctx, norm);
  }
  if (norm.layers["tidal-haze"]) {
    drawTidalHazeLfxFront(ctx, norm);
  }
  if (norm.layers["optical-glare"]) {
    drawOpticalGlareLfx(ctx, norm);
  }
  ctx.restore();
}
