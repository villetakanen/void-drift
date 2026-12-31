import { staticContact, type sweepContact } from "./collision-geometry";
import type { CollisionBody } from "./collisions";

type Contact = NonNullable<ReturnType<typeof sweepContact>>;
export const GRAZE_HORIZON = 1 / 30;

/** Strength of the unimpeded first-touch response for two dynamic bodies. */
export function grazeScale(
  a: CollisionBody,
  b: CollisionBody,
  c: Contact,
): number {
  if (a.kind !== "dynamic" || b.kind !== "dynamic" || c.depth >= 1) return 1;
  const pose = (body: CollisionBody, t: number) => ({
    x: body.end.x + body.vx * t,
    y: body.end.y + body.vy * t,
    rotation: body.end.rotation + body.spin * t,
  });
  const at = (t: number) =>
    staticContact(a.shape, pose(a, t), b.shape, pose(b, t), 1);
  const speed =
    Math.hypot(a.vx - b.vx, a.vy - b.vy) +
    Math.abs(a.spin) * a.shape.radius +
    Math.abs(b.spin) * b.shape.radius;
  const samples = 32;
  // Fast motion could cross deeply between samples, so retain full response.
  if ((speed * GRAZE_HORIZON) / samples > 1) return 1;
  let depth = Math.max(0, c.depth);
  for (let i = 1; i <= samples; i++) {
    const contact = at((GRAZE_HORIZON * i) / samples);
    // Contact lasting the whole forecast is sustained, even at low speed.
    if (i === samples && contact) return 1;
    depth = Math.max(depth, contact?.depth ?? 0);
    if (depth >= 1) return 1;
  }
  return depth * depth * (3 - 2 * depth);
}
