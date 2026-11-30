import { FIGHTER, SCOUT, WASP } from "@void-drift/mode-a";
import type { CadPoint2D } from "./model";
import type { PlacedCockpit } from "./model-schema";

// The production polygon renderer paints a 0.35-unit mitered outline.
// Offset its perimeter by half that width so picks and frames include the trim.
function outlined(points: CadPoint2D[]): CadPoint2D[] {
  const area = points.reduce((sum, point, i) => {
    const next = points[(i + 1) % points.length];
    return sum + point.x * next.y - next.x * point.y;
  }, 0);
  const normal = (a: CadPoint2D, b: CadPoint2D) => {
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const sign = area > 0 ? 1 : -1;
    return { x: (sign * dy) / length, y: (-sign * dx) / length };
  };
  return points.map((point, i) => {
    const before = normal(
      points[(i + points.length - 1) % points.length],
      point,
    );
    const after = normal(point, points[(i + 1) % points.length]);
    const factor = 0.175 / (1 + before.x * after.x + before.y * after.y);
    return {
      x: point.x + (before.x + after.x) * factor,
      y: point.y + (before.y + after.y) * factor,
    };
  });
}

// Production geometry is in game-local coordinates (+x forward). CAD is bow-up.
export function cockpitShapes(cockpit: PlacedCockpit): CadPoint2D[][] {
  const convert = ([x, y]: readonly [number, number]) => ({
    x: cockpit.x + y,
    y: cockpit.y - x,
  });
  if (cockpit.ship === "scout") {
    const c = SCOUT.cockpit;
    return [
      Array.from({ length: 64 }, (_, i) => {
        const angle = (i * Math.PI * 2) / 64;
        return convert([
          c.x + c.collarRadius * Math.cos(angle),
          c.y + c.collarRadius * Math.sin(angle),
        ]);
      }),
    ];
  }
  const panes = WASP.facets.slice(-2).map((facet) => facet.points);
  const perimeter =
    cockpit.ship === "fighter"
      ? FIGHTER.cockpit
      : [...panes[1], panes[0][2], panes[0][1]];
  return [outlined(perimeter.map(convert))];
}

export function containsPolygon(
  points: readonly CadPoint2D[],
  point: CadPoint2D,
): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[j];
    const b = points[i];
    const cross = (point.x - a.x) * (b.y - a.y) - (point.y - a.y) * (b.x - a.x);
    if (
      Math.abs(cross) < 1e-9 &&
      point.x >= Math.min(a.x, b.x) &&
      point.x <= Math.max(a.x, b.x) &&
      point.y >= Math.min(a.y, b.y) &&
      point.y <= Math.max(a.y, b.y)
    )
      return true;
    if (
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    )
      inside = !inside;
  }
  return inside;
}

export function hitCockpit(cockpit: PlacedCockpit, point: CadPoint2D): boolean {
  if (cockpit.ship === "scout") {
    const c = SCOUT.cockpit;
    return (
      Math.hypot(point.x - cockpit.x - c.y, point.y - cockpit.y + c.x) <=
      c.collarRadius
    );
  }
  return cockpitShapes(cockpit).some((shape) => containsPolygon(shape, point));
}
