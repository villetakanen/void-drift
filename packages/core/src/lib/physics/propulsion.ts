import type { GameObject } from "./Physics";

/**
 * Apply an engine impulse to velocity in world units per second. Direction is
 * radians, acceleration world units per second squared, limit a positive speed
 * in world units per second, and dt seconds. Acceleration is assumed positive.
 * Return the delivered acceleration fraction before velocity normalization.
 */
export function engineImpulse(
  ship: GameObject,
  direction: number,
  acceleration: number,
  limit: number,
  dt: number,
) {
  const speed = ship.vel.mag();
  const dx = Math.cos(direction),
    dy = Math.sin(direction);
  const along = speed > 0 ? (ship.vel.x * dx + ship.vel.y * dy) / speed : 0;
  const taper = Math.max(0, 1 - speed / limit);
  const radial = acceleration * along;
  let ax = acceleration * dx,
    ay = acceleration * dy;
  if (speed > 0 && radial > 0) {
    ax -= (ship.vel.x / speed) * radial * (1 - taper);
    ay -= (ship.vel.y / speed) * radial * (1 - taper);
  }
  ship.vel.x += ax * dt;
  ship.vel.y += ay * dt;
  const next = ship.vel.mag();
  // Even a perpendicular finite impulse adds energy unless normalized.
  const allowed = Math.max(speed, limit);
  if (next > allowed) ship.vel.mult(allowed / next);
  return Math.hypot(ax, ay) / acceleration;
}
