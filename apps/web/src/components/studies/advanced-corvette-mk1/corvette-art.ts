import {
  type BuildMount,
  drawAegisMk2Glass,
  ENGINE_ACCENT,
  ENGINE_ART,
  engineArtId,
  PARTS,
} from "@void-drift/mode-a";
import type { CorvetteOptions } from "./corvette-flight";
import medium from "./pivot-medium.svg.txt?raw";

// Parse only the authored path elements, once and lazily in the browser. The
// embedded cockpit image is drawn with the same shared vector glass instead.
let hull: { path: Path2D; fill: string }[] | undefined;
export function drawHull(
  ctx: CanvasRenderingContext2D,
  afterFaces?: (ctx: CanvasRenderingContext2D) => void,
) {
  hull ??= Array.from(
    medium.matchAll(/<path\s+[^>]*d="([^"]+)"[^>]*fill="([^"]+)"[^>]*\/>/g),
    (match) => ({ path: new Path2D(match[1]), fill: match[2] }),
  );
  ctx.save();
  try {
    ctx.translate(9.9125, 0);
    ctx.rotate(Math.PI / 2);
    for (const face of hull) {
      ctx.fillStyle = face.fill;
      ctx.fill(face.path);
    }
    if (afterFaces) {
      ctx.save();
      try {
        afterFaces(ctx);
      } finally {
        ctx.restore();
      }
    }
  } finally {
    ctx.restore();
  }
  ctx.save();
  ctx.translate(16.4125, 0);
  drawAegisMk2Glass(ctx);
  ctx.restore();
}

export function drawEngine(
  ctx: CanvasRenderingContext2D,
  mount: BuildMount & { part: CorvetteOptions["engines"][number] },
) {
  const id = mount.part;
  ctx.save();
  ctx.translate(mount.x, mount.y);
  ctx.rotate(mount.angle);
  ctx.translate(PARTS[id].mount, 0);
  for (const face of ENGINE_ART[engineArtId(id)][3]) {
    ctx.fillStyle =
      face.color === "currentColor"
        ? id === "fusion"
          ? ENGINE_ACCENT.fusion
          : ENGINE_ACCENT.plasma
        : face.color;
    ctx.beginPath();
    face.points.forEach(([x, y], i) => {
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
