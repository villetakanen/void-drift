import { forwardPolygonContacts } from "@void-drift/core";
import type { SalvageBody } from "./salvage";

/** Material witnesses within the cannon's forward acquisition rectangle. */
export function shipForwardContacts(
  body: SalvageBody,
  x: number,
  y: number,
  angle: number,
  width: number,
  range: number,
) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  if (body.collisionShape?.pieces?.length) {
    const bc = Math.cos(body.rotation),
      bs = Math.sin(body.rotation);
    const polygons = body.collisionShape.pieces.map((piece) =>
      piece.map(([px, py]) => ({
        x: body.x + px * bc - py * bs,
        y: body.y + px * bs + py * bc,
      })),
    );
    return forwardPolygonContacts(polygons, x, y, angle, width, range);
  }
  // Legacy circular ships retain their circle-based acquisition behavior.
  const dx = body.x - x,
    dy = body.y - y;
  const forward = dx * c + dy * s,
    lateral = -dx * s + dy * c;
  const f = Math.max(0, Math.min(range, forward));
  const l = Math.max(-width / 2, Math.min(width / 2, lateral));
  if ((forward - f) ** 2 + (lateral - l) ** 2 > body.radius ** 2) return [];
  return [{ x: x + f * c - l * s, y: y + f * s + l * c }];
}
