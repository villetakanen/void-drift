import type {
  DebrisShard,
  WhiteDwarfPalette,
  WhiteDwarfProfile,
} from "./white-dwarf-profile";

export type WhiteDwarfConcept = "glare" | "corona" | "lens";

export interface WhiteDwarfConceptMeta {
  id: WhiteDwarfConcept;
  label: string;
  shortLabel: string;
}

export const WHITE_DWARF_CONCEPTS: readonly WhiteDwarfConceptMeta[] = [
  { id: "glare", label: "A · Hard Glare", shortLabel: "A · Hard Glare" },
  { id: "corona", label: "B · Shear Corona", shortLabel: "B · Shear Corona" },
  { id: "lens", label: "C · Inward Lens", shortLabel: "C · Inward Lens" },
] as const;

export interface DrawWhiteDwarfOptions {
  x: number;
  y: number;
  radius: number;
  palette: WhiteDwarfPalette;
  concept: WhiteDwarfConcept;
  timeSec: number;
}

function resolveDrawOptions(
  optionsOrX: DrawWhiteDwarfOptions | number,
  cy?: number,
  profile?: WhiteDwarfProfile,
  concept?: WhiteDwarfConcept,
  timeSec?: number,
): DrawWhiteDwarfOptions {
  if (typeof optionsOrX === "object") {
    return optionsOrX;
  }
  if (
    cy === undefined ||
    profile === undefined ||
    concept === undefined ||
    timeSec === undefined
  ) {
    throw new TypeError(
      "Expected (ctx, cx, cy, profile, concept, timeSec) arguments",
    );
  }
  return {
    x: optionsOrX,
    y: cy,
    radius: profile.radius,
    palette: profile.palette,
    concept,
    timeSec,
  };
}

function hexChannels(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

function withAlpha(hex: string, alpha: number): string {
  const [red, green, blue] = hexChannels(hex);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${red}, ${green}, ${blue}, ${clamped})`;
}

/** World pass: solid white-dwarf body artwork (transparent outside body). */
export function drawWhiteDwarfWorld(
  ctx: CanvasRenderingContext2D,
  options: DrawWhiteDwarfOptions,
): void;
export function drawWhiteDwarfWorld(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  profile: WhiteDwarfProfile,
  concept: WhiteDwarfConcept,
  timeSec: number,
): void;
export function drawWhiteDwarfWorld(
  ctx: CanvasRenderingContext2D,
  optionsOrX: DrawWhiteDwarfOptions | number,
  cy?: number,
  profile?: WhiteDwarfProfile,
  conceptArg?: WhiteDwarfConcept,
  timeSecArg?: number,
): void {
  const { x, y, radius, palette, concept, timeSec } = resolveDrawOptions(
    optionsOrX,
    cy,
    profile,
    conceptArg,
    timeSecArg,
  );
  ctx.save();

  if (concept === "glare") {
    // Razor-crisp bright core with a thin high-contrast hot rim stroke.
    ctx.fillStyle = palette.core;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    const rimWidth = Math.max(0.9, radius * 0.09);
    ctx.strokeStyle = palette.coronaInner;
    ctx.lineWidth = rimWidth;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.8, radius - rimWidth * 0.5), 0, Math.PI * 2);
    ctx.stroke();
  } else if (concept === "corona") {
    // Stark core with 2-step concentric limb banding so the surface reads agitated up close.
    const bandPulse = 0.015 * Math.sin(timeSec * 3.4);

    ctx.fillStyle = palette.coronaOuter;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.coronaInner;
    ctx.beginPath();
    ctx.arc(x, y, radius * (0.94 + bandPulse), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.core;
    ctx.beginPath();
    ctx.arc(x, y, radius * (0.85 - bandPulse * 0.6), 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = withAlpha(palette.coronaInner, 0.85);
    ctx.lineWidth = Math.max(0.65, radius * 0.04);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Inward Lens: faint dark-contrast void ring just outside the limb beneath a blinding disc.
    const ringWidth = Math.max(1.6, radius * 0.22);
    ctx.strokeStyle = "rgba(3, 5, 11, 0.72)";
    ctx.lineWidth = ringWidth;
    ctx.beginPath();
    ctx.arc(x, y, radius + ringWidth * 0.42, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = palette.core;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** FX pass: halos and shearing plasma layers driving Void Drift's derived CSS glow. */
export function drawWhiteDwarfFx(
  ctx: CanvasRenderingContext2D,
  options: DrawWhiteDwarfOptions,
): void;
export function drawWhiteDwarfFx(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  profile: WhiteDwarfProfile,
  concept: WhiteDwarfConcept,
  timeSec: number,
): void;
export function drawWhiteDwarfFx(
  ctx: CanvasRenderingContext2D,
  optionsOrX: DrawWhiteDwarfOptions | number,
  cy?: number,
  profile?: WhiteDwarfProfile,
  conceptArg?: WhiteDwarfConcept,
  timeSecArg?: number,
): void {
  const { x, y, radius, palette, concept, timeSec } = resolveDrawOptions(
    optionsOrX,
    cy,
    profile,
    conceptArg,
    timeSecArg,
  );
  ctx.save();

  if (concept === "glare") {
    // Intense compact radial halo (~3.4x radius) plus a tight bright inner limb ring.
    const outer = radius * 3.4;
    const halo = ctx.createRadialGradient(x, y, radius * 0.4, x, y, outer);
    halo.addColorStop(0, withAlpha(palette.coronaInner, 0.92));
    halo.addColorStop(0.32, withAlpha(palette.coronaInner, 0.56));
    halo.addColorStop(0.62, withAlpha(palette.coronaOuter, 0.22));
    halo.addColorStop(1, withAlpha(palette.coronaOuter, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(x - outer, y - outer, outer * 2, outer * 2);

    ctx.strokeStyle = withAlpha(palette.core, 0.82);
    ctx.lineWidth = Math.max(1.2, radius * 0.16);
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.08, 0, Math.PI * 2);
    ctx.stroke();
  } else if (concept === "corona") {
    // Subtle core glow plus layered, rotating asymmetric sheared plasma halo ellipses.
    const baseOuter = radius * 2.85;
    const baseGlow = ctx.createRadialGradient(
      x,
      y,
      radius * 0.35,
      x,
      y,
      baseOuter,
    );
    baseGlow.addColorStop(0, withAlpha(palette.coronaInner, 0.54));
    baseGlow.addColorStop(0.45, withAlpha(palette.coronaOuter, 0.2));
    baseGlow.addColorStop(1, withAlpha(palette.coronaOuter, 0));
    ctx.fillStyle = baseGlow;
    ctx.fillRect(x - baseOuter, y - baseOuter, baseOuter * 2, baseOuter * 2);

    const shears = [
      { speed: 0.36, rx: 2.25, ry: 1.32, offset: 0.18, alpha: 0.32 },
      { speed: -0.52, rx: 2.65, ry: 1.44, offset: -0.22, alpha: 0.24 },
      { speed: 0.74, rx: 1.82, ry: 1.15, offset: 0.14, alpha: 0.38 },
    ];
    for (let i = 0; i < shears.length; i++) {
      const shear = shears[i];
      const angle = timeSec * shear.speed + i * 1.15;
      const ox = Math.cos(angle * 0.65) * radius * shear.offset;
      const oy = Math.sin(angle * 0.65) * radius * shear.offset;
      const color = i % 2 === 0 ? palette.coronaInner : palette.coronaOuter;

      ctx.save();
      ctx.translate(x + ox, y + oy);
      ctx.rotate(angle);
      ctx.strokeStyle = withAlpha(color, shear.alpha);
      ctx.lineWidth = Math.max(1.3, radius * 0.24);
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        radius * shear.rx,
        radius * shear.ry,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }

    // Drifting plasma wisps outside the sheared envelope.
    for (let i = 0; i < 3; i++) {
      const phase = (timeSec * 0.22 + i / 3) % 1;
      const arcAngle = i * 2.09 + timeSec * 0.28;
      const wispR = radius * (1.4 + phase * 1.45);
      ctx.strokeStyle = withAlpha(
        palette.coronaOuter,
        0.25 * Math.sin(phase * Math.PI),
      );
      ctx.lineWidth = Math.max(1, radius * 0.12);
      ctx.beginPath();
      ctx.arc(x, y, wispR, arcAngle - 0.55, arcAngle + 0.55);
      ctx.stroke();
    }
  } else {
    // Inward Lens: compact cold halo (~2.6x radius) with sharp falloff for crisp LFX rings.
    const outer = radius * 2.6;
    const halo = ctx.createRadialGradient(x, y, radius * 0.72, x, y, outer);
    halo.addColorStop(0, withAlpha(palette.coronaInner, 0.52));
    halo.addColorStop(0.38, withAlpha(palette.coronaOuter, 0.18));
    halo.addColorStop(1, withAlpha(palette.coronaOuter, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(x - outer, y - outer, outer * 2, outer * 2);
  }

  ctx.restore();
}

function drawDiffractionSpike(
  ctx: CanvasRenderingContext2D,
  length: number,
  halfWidth: number,
  angle: number,
  coreColor: string,
  accentColor: string,
  alpha: number,
): void {
  ctx.save();
  ctx.rotate(angle);
  const grad = ctx.createLinearGradient(-length, 0, length, 0);
  grad.addColorStop(0, withAlpha(accentColor, 0));
  grad.addColorStop(0.35, withAlpha(accentColor, alpha * 0.65));
  grad.addColorStop(0.5, withAlpha(coreColor, Math.min(1, alpha)));
  grad.addColorStop(0.65, withAlpha(accentColor, alpha * 0.65));
  grad.addColorStop(1, withAlpha(accentColor, 0));

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-length, 0);
  ctx.lineTo(0, -halfWidth);
  ctx.lineTo(length, 0);
  ctx.lineTo(0, halfWidth);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** LFX pass: crisp live light (diffraction spikes, magnetic loops, inward/Einstein rings). */
export function drawWhiteDwarfLfx(
  ctx: CanvasRenderingContext2D,
  options: DrawWhiteDwarfOptions,
): void;
export function drawWhiteDwarfLfx(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  profile: WhiteDwarfProfile,
  concept: WhiteDwarfConcept,
  timeSec: number,
): void;
export function drawWhiteDwarfLfx(
  ctx: CanvasRenderingContext2D,
  optionsOrX: DrawWhiteDwarfOptions | number,
  cy?: number,
  profile?: WhiteDwarfProfile,
  conceptArg?: WhiteDwarfConcept,
  timeSecArg?: number,
): void {
  const { x, y, radius, palette, concept, timeSec } = resolveDrawOptions(
    optionsOrX,
    cy,
    profile,
    conceptArg,
    timeSecArg,
  );
  ctx.save();

  if (concept === "glare") {
    // Subtle high-frequency optical scintillation + crisp thin hot limb highlight.
    const primaryScint =
      1 + 0.06 * Math.sin(timeSec * 9.5) + 0.04 * Math.sin(timeSec * 2.7);
    const diagScint =
      1 +
      0.07 * Math.sin(timeSec * 12.2 + 1.4) -
      0.03 * Math.sin(timeSec * 3.1);
    const alphaMod = 0.88 + 0.12 * Math.sin(timeSec * 14.5);
    const shimmerRot = 0.025 * Math.sin(timeSec * 1.3);

    ctx.strokeStyle = withAlpha(palette.core, 0.78);
    ctx.lineWidth = Math.max(0.85, radius * 0.065);
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.03, 0, Math.PI * 2);
    ctx.stroke();

    // 4 primary tapered spikes (~4.8x radius) + 4 shorter diagonal spikes (~2.4x radius).
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(shimmerRot);
    const primaryLen = radius * 4.8 * primaryScint;
    const primaryWidth = Math.max(1.2, radius * 0.14);
    drawDiffractionSpike(
      ctx,
      primaryLen,
      primaryWidth,
      0,
      palette.core,
      palette.accent,
      0.92 * alphaMod,
    );
    drawDiffractionSpike(
      ctx,
      primaryLen,
      primaryWidth,
      Math.PI / 2,
      palette.core,
      palette.accent,
      0.92 * alphaMod,
    );

    const diagLen = radius * 2.4 * diagScint;
    const diagWidth = Math.max(0.85, radius * 0.085);
    drawDiffractionSpike(
      ctx,
      diagLen,
      diagWidth,
      Math.PI / 4,
      palette.core,
      palette.accent,
      0.66 * alphaMod,
    );
    drawDiffractionSpike(
      ctx,
      diagLen,
      diagWidth,
      (Math.PI * 3) / 4,
      palette.core,
      palette.accent,
      0.66 * alphaMod,
    );
    ctx.restore();
  } else if (concept === "corona") {
    // 5 deterministic animated magnetic plasma arcs and flickering coronal loops.
    const arcCount = 5;
    for (let i = 0; i < arcCount; i++) {
      const baseAngle = (i / arcCount) * Math.PI * 2 + timeSec * 0.38;
      const flicker =
        0.5 + 0.45 * Math.sin(timeSec * (5.2 + i * 1.4) + i * 2.1);
      const span = 0.38 + 0.14 * Math.sin(timeSec * 2.3 + i);
      const a0 = baseAngle - span * 0.5;
      const a1 = baseAngle + span * 0.5;
      const anchorR = radius * 0.94;
      const apexR =
        radius * (1.46 + 0.42 * Math.sin(timeSec * 2.6 + i * 1.7) ** 2);
      const shearSkew = 0.14 * Math.sin(timeSec * 3.9 + i * 1.3);

      const x0 = x + Math.cos(a0) * anchorR;
      const y0 = y + Math.sin(a0) * anchorR;
      const x1 = x + Math.cos(a1) * anchorR;
      const y1 = y + Math.sin(a1) * anchorR;
      const cx = x + Math.cos(baseAngle + shearSkew) * apexR;
      const cy = y + Math.sin(baseAngle + shearSkew) * apexR;

      ctx.strokeStyle = withAlpha(palette.coronaInner, flicker * 0.85);
      ctx.lineWidth = Math.max(1, radius * 0.1);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();

      ctx.strokeStyle = withAlpha(palette.accent, flicker * 0.78);
      ctx.lineWidth = Math.max(0.65, radius * 0.05);
      ctx.stroke();
    }
  } else {
    // Inward Lens: 3 thin high-contrast rings contracting inward from 3.8x while brightening.
    const ringCount = 3;
    const outerMultiplier = 3.8;
    const innerMultiplier = 1.04;
    for (let i = 0; i < ringCount; i++) {
      const phase = (timeSec * 0.48 + i / ringCount) % 1;
      const ringRadius =
        radius *
        (outerMultiplier - phase * (outerMultiplier - innerMultiplier));
      const collapseFade = phase > 0.94 ? (1 - phase) / 0.06 : 1;
      const alpha = 0.64 * phase ** 0.85 * collapseFade;

      ctx.strokeStyle = withAlpha(palette.coronaInner, alpha);
      ctx.lineWidth = Math.max(0.85, radius * 0.058);
      ctx.beginPath();
      ctx.arc(x, y, ringRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Translucent Einstein-ring refraction halo (~1.65x radius) with drifting caustic arcs.
    const einsteinRadius = radius * 1.65;
    ctx.strokeStyle = withAlpha(palette.accent, 0.36);
    ctx.lineWidth = Math.max(0.9, radius * 0.06);
    ctx.beginPath();
    ctx.arc(x, y, einsteinRadius, 0, Math.PI * 2);
    ctx.stroke();

    const lensRot = timeSec * 0.22;
    ctx.strokeStyle = withAlpha(palette.core, 0.78);
    ctx.lineWidth = Math.max(1.1, radius * 0.085);
    for (const offset of [0, Math.PI]) {
      ctx.beginPath();
      ctx.arc(
        x,
        y,
        einsteinRadius,
        lensRot + offset - 0.52,
        lensRot + offset + 0.52,
      );
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * World pass for orbiting debris shards: dark slate/charcoal faceted bodies
 * with crisp star-facing lit edges computed from edge outward normals.
 */
export function drawDebrisWorld(
  ctx: CanvasRenderingContext2D,
  shards: readonly DebrisShard[],
  cx: number,
  cy: number,
  timeSec: number,
  palette: WhiteDwarfPalette,
): void {
  if (shards.length === 0) return;
  ctx.save();

  for (const shard of shards) {
    const orbitAngle = shard.angle0 + shard.omega * timeSec;
    const sx = cx + Math.cos(orbitAngle) * shard.orbitRadius;
    const sy = cy + Math.sin(orbitAngle) * shard.orbitRadius;
    const tumble = shard.tumble0 + shard.tumbleSpeed * timeSec;

    // Direction from shard toward star centre in shard-local rotated coordinates.
    const localToStar = orbitAngle + Math.PI - tumble;
    const dirX = Math.cos(localToStar);
    const dirY = Math.sin(localToStar);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(tumble);

    const pts = shard.vertices;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const px = pts[i].x * shard.radius;
      const py = pts[i].y * shard.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = shard.bodyColor;
    ctx.fill();
    ctx.strokeStyle = "#0b0e16";
    ctx.lineWidth = 0.65;
    ctx.stroke();

    // Star-facing lit rim computed directly from each edge's outward normal.
    const edgeWidth = Math.max(0.8, shard.radius * 0.25);
    ctx.lineCap = "round";
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const len = Math.hypot(ex, ey);
      if (len === 0) continue;
      const nx = ey / len;
      const ny = -ex / len;
      const facing = nx * dirX + ny * dirY;
      if (facing <= 0.12) continue;

      const rimColor = facing > 0.62 ? palette.core : palette.coronaInner;
      ctx.strokeStyle = withAlpha(rimColor, Math.min(1, 0.4 + facing * 0.6));
      ctx.lineWidth = edgeWidth;
      ctx.beginPath();
      ctx.moveTo(a.x * shard.radius, a.y * shard.radius);
      ctx.lineTo(b.x * shard.radius, b.y * shard.radius);
      ctx.stroke();
    }

    ctx.restore();
  }

  ctx.restore();
}

/** LFX pass for orbiting debris: specular pin-glints on metallic shards catching starlight. */
export function drawDebrisLfx(
  ctx: CanvasRenderingContext2D,
  shards: readonly DebrisShard[],
  cx: number,
  cy: number,
  timeSec: number,
  palette: WhiteDwarfPalette,
): void {
  if (shards.length === 0) return;
  ctx.save();

  for (const shard of shards) {
    if (!shard.metallic) continue;
    const orbitAngle = shard.angle0 + shard.omega * timeSec;
    const tumble = shard.tumble0 + shard.tumbleSpeed * timeSec;
    const glintWave = Math.sin(tumble * 2 + shard.angle0 * 3);
    if (glintWave <= 0.36) continue;

    const strength = (glintWave - 0.36) / 0.64;
    const sx = cx + Math.cos(orbitAngle) * shard.orbitRadius;
    const sy = cy + Math.sin(orbitAngle) * shard.orbitRadius;
    const toStar = orbitAngle + Math.PI;
    const gx = sx + Math.cos(toStar) * shard.radius * 0.72;
    const gy = sy + Math.sin(toStar) * shard.radius * 0.72;
    const arm = shard.radius * (0.55 + 0.68 * strength);

    ctx.strokeStyle = withAlpha(palette.core, 0.78 * strength);
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(gx - arm, gy);
    ctx.lineTo(gx + arm, gy);
    ctx.moveTo(gx, gy - arm);
    ctx.lineTo(gx, gy + arm);
    ctx.stroke();

    ctx.fillStyle = withAlpha(palette.accent, 0.92 * strength);
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(0.85, shard.radius * 0.22), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
