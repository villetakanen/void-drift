import { drawStabilizerOutlet, STABILIZER_ART } from "@void-drift/core";
import type { StabilizerPair } from "./model-schema";
import { LEGACY_TO_WU } from "./world-units";

/** Transform the production force-axis artwork into bow-up CAD coordinates. */
export function stabilizerTransform(pair: StabilizerPair, side: 1 | -1) {
  const angle = (pair.aim * Math.PI) / 180 + Math.PI / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    a: side * cos * LEGACY_TO_WU,
    b: sin * LEGACY_TO_WU,
    c: -side * sin * LEGACY_TO_WU,
    d: cos * LEGACY_TO_WU,
    x: side * pair.x,
    y: pair.y,
  };
}

/** Endpoints of the painted cyan slit, used by stage hit testing. */
export function stabilizerSlit(pair: StabilizerPair, side: 1 | -1) {
  const t = stabilizerTransform(pair, side);
  const { slit } = STABILIZER_ART;
  return {
    x1: t.x + t.a * slit.x + t.c * slit.y1,
    y1: t.y + t.b * slit.x + t.d * slit.y1,
    x2: t.x + t.a * slit.x + t.c * slit.y2,
    y2: t.y + t.b * slit.x + t.d * slit.y2,
  };
}

/** Hit the painted housing or a small margin around its edges. */
export function hitsStabilizerHousing(
  pair: StabilizerPair,
  side: 1 | -1,
  point: { x: number; y: number },
  tolerance: number,
) {
  const t = stabilizerTransform(pair, side);
  const dx = point.x - t.x;
  const dy = point.y - t.y;
  // Invert the uniform scale and reflected rotation.
  const x = (t.a * dx + t.b * dy) / (LEGACY_TO_WU * LEGACY_TO_WU);
  const y = (t.c * dx + t.d * dy) / (LEGACY_TO_WU * LEGACY_TO_WU);
  const points = STABILIZER_ART.housing.points;
  let inside = false;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    if (y1 > y !== y2 > y && x < x1 + ((y - y1) * (x2 - x1)) / (y2 - y1))
      inside = !inside;
    const edgeX = x2 - x1;
    const edgeY = y2 - y1;
    const along = Math.max(
      0,
      Math.min(
        1,
        ((x - x1) * edgeX + (y - y1) * edgeY) / (edgeX * edgeX + edgeY * edgeY),
      ),
    );
    if (
      Math.hypot(x - x1 - along * edgeX, y - y1 - along * edgeY) <=
      tolerance / LEGACY_TO_WU
    )
      return true;
  }
  return inside;
}

export function drawStabilizerHardware(
  ctx: CanvasRenderingContext2D,
  pairs: readonly StabilizerPair[],
) {
  for (const pair of pairs) {
    for (const side of [-1, 1] as const) {
      const t = stabilizerTransform(pair, side);
      ctx.save();
      ctx.transform(t.a, t.b, t.c, t.d, t.x, t.y);
      drawStabilizerOutlet(ctx);
      ctx.restore();
    }
  }
}
