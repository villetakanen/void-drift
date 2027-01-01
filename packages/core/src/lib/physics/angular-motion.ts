/** Angular speed below this threshold (radians per second) is treated as zero. */
export const ANGULAR_ZERO_TOLERANCE = 1e-10;

/**
 * Return a signed command or fractional counter-burn without reversing spin.
 * Spin is radians per second, acceleration radians per second squared, and dt
 * seconds. Braking assumes positive acceleration and dt.
 */
export function angularBurn(
  command: number,
  spin: number,
  acceleration: number,
  dt: number,
) {
  if (!command && Math.abs(spin) < ANGULAR_ZERO_TOLERANCE)
    return { direction: 0, duty: 0 };
  return {
    direction: command || -Math.sign(spin),
    duty: command ? 1 : Math.min(1, Math.abs(spin) / (acceleration * dt)),
  };
}

/**
 * Integrate angle in radians and spin in radians per second, using deltaOmega
 * in radians per second, a positive maxTurn in radians per second, and dt in
 * seconds. The returned angle is not normalized.
 */
export function advanceAngularMotion(
  angle: number,
  spin: number,
  deltaOmega: number,
  maxTurn: number,
  dt: number,
  braking: boolean,
) {
  let velocity = Math.max(-maxTurn, Math.min(maxTurn, spin + deltaOmega));
  if (braking && Math.abs(velocity) < ANGULAR_ZERO_TOLERANCE) velocity = 0;
  return { angle: angle + velocity * dt, velocity };
}
