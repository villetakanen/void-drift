import type { YellowStarPalette } from "@void-drift/core";
import type { DebrisShard, WhiteDwarfPalette } from "./white-dwarf-profile";

export interface DrawYellowStarOptions {
  x: number;
  y: number;
  radius: number;
  palette: YellowStarPalette;
  timeSec?: number;
  haloScale?: number;
}

function hexChannels(hex: string): [number, number, number] {
  if (hex.startsWith("#") && hex.length === 4) {
    return [
      Number.parseInt(hex[1] + hex[1], 16),
      Number.parseInt(hex[2] + hex[2], 16),
      Number.parseInt(hex[3] + hex[3], 16),
    ];
  }
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function withAlpha(hex: string, alpha: number): string {
  const [red, green, blue] = hexChannels(hex);
  return `rgba(${red}, ${green}, ${blue}, ${clamp(alpha, 0, 1)})`;
}

function isValidCircle(x: number, y: number, radius: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    Number.isFinite(radius) &&
    radius > 0
  );
}

/** Yellow-star World pass: solid warm sphere (`palette.body`) with subtle spherical limb sheen. */
export function drawYellowStarWorld(
  ctx: CanvasRenderingContext2D,
  options: DrawYellowStarOptions,
): void {
  const { x, y, radius, palette } = options;
  if (!isValidCircle(x, y, radius)) return;

  ctx.save();
  ctx.fillStyle = palette.body;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  const sheen = ctx.createRadialGradient(
    x - radius * 0.16,
    y - radius * 0.16,
    radius * 0.08,
    x,
    y,
    radius,
  );
  sheen.addColorStop(0, withAlpha(palette.coronaInner, 0.22));
  sheen.addColorStop(0.62, withAlpha(palette.body, 0));
  sheen.addColorStop(0.9, withAlpha(palette.coronaOuter, 0.08));
  sheen.addColorStop(1, withAlpha(palette.coronaOuter, 0.24));

  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Yellow-star FX pass: steady warm corona gradient driving derived CSS bloom. */
export function drawYellowStarFx(
  ctx: CanvasRenderingContext2D,
  options: DrawYellowStarOptions,
): void {
  const { x, y, radius, palette } = options;
  if (!isValidCircle(x, y, radius)) return;

  const haloScale = Math.max(0, options.haloScale ?? 1);
  const inner = radius * 0.85;
  const outer = radius * (1 + 1.25 * haloScale);
  if (outer <= inner) return;

  ctx.save();
  const corona = ctx.createRadialGradient(x, y, inner, x, y, outer);
  corona.addColorStop(0, withAlpha(palette.coronaInner, 0.26));
  corona.addColorStop(0.48, withAlpha(palette.coronaOuter, 0.1));
  corona.addColorStop(1, withAlpha(palette.coronaOuter, 0));

  ctx.fillStyle = corona;
  ctx.fillRect(x - outer, y - outer, outer * 2, outer * 2);
  ctx.restore();
}

/** Yellow-star LFX pass: 3 outward-expanding concentric pulse rings. */
export function drawYellowStarLfx(
  ctx: CanvasRenderingContext2D,
  options: DrawYellowStarOptions,
): void {
  const { x, y, radius, palette } = options;
  if (!isValidCircle(x, y, radius)) return;

  const haloScale = Math.max(0, options.haloScale ?? 1);
  const travel = radius * 1.4 * haloScale;
  if (travel <= 0) return;

  const timeSec = Number.isFinite(options.timeSec) ? (options.timeSec ?? 0) : 0;
  const rawPhase = ((timeSec * 18) % travel) / travel;
  const phase = rawPhase < 0 ? rawPhase + 1 : rawPhase;

  ctx.save();
  ctx.lineWidth = Math.max(0.8, radius / 90);
  for (let i = 0; i < 3; i++) {
    const ringPhase = (phase + i / 3) % 1;
    const alpha = 0.34 * (1 - ringPhase);
    ctx.strokeStyle = withAlpha(palette.coronaInner, alpha);
    ctx.beginPath();
    ctx.arc(x, y, radius + ringPhase * travel, 0, Math.PI * 2);
    ctx.stroke();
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
