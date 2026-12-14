import { colormaps } from "./colormaps";
import type { CirclePart } from "./model-schema";

// A finite centre and radius can add up to more than Number.MAX_VALUE.
const bounded = (n: number) =>
  Math.max(-Number.MAX_VALUE, Math.min(Number.MAX_VALUE, n));

export function circleCorners({
  x,
  y,
  radius,
}: Pick<CirclePart, "x" | "y" | "radius">) {
  return [
    { x: bounded(x - radius), y: bounded(y - radius) },
    { x: bounded(x + radius), y: bounded(y + radius) },
  ];
}

export function circleGradient({
  x,
  y,
  radius,
  colormap,
  appearance,
}: CirclePart) {
  const dy = radius / Math.sqrt(5);
  const dx = 2 * dy;
  // CAD shade steps 2 and 8 correspond to ramp stops 70 and 10.
  const { colors } = colormaps[colormap];
  const raised = appearance === "raised";
  return {
    x1: bounded(x - dx),
    y1: bounded(y - dy),
    x2: bounded(x + dx),
    y2: bounded(y + dy),
    start: colors[raised ? 2 : 8],
    end: colors[raised ? 8 : 2],
  };
}

export function drawCircle(ctx: CanvasRenderingContext2D, part: CirclePart) {
  const { x1, y1, x2, y2, start, end } = circleGradient(part);
  const fill = ctx.createLinearGradient(x1, y1, x2, y2);
  fill.addColorStop(0, start);
  fill.addColorStop(1, end);
  ctx.beginPath();
  ctx.arc(part.x, part.y, part.radius, 0, 2 * Math.PI);
  ctx.fillStyle = fill;
  ctx.fill();
}
