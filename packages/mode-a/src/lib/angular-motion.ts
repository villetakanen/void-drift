/** Signed command or fractional counter-burn, stopping without reversing spin. */
export function angularBurn(
  command: number,
  spin: number,
  acceleration: number,
  dt: number,
) {
  if (!command && Math.abs(spin) < 1e-10) return { direction: 0, duty: 0 };
  return {
    direction: command || -Math.sign(spin),
    duty: command ? 1 : Math.min(1, Math.abs(spin) / (acceleration * dt)),
  };
}

/** Semi-implicit angular integration, with the ship turn cap and zero snap. */
export function advanceAngularMotion(
  angle: number,
  spin: number,
  deltaOmega: number,
  maxTurn: number,
  dt: number,
  braking: boolean,
) {
  let velocity = Math.max(-maxTurn, Math.min(maxTurn, spin + deltaOmega));
  if (braking && Math.abs(velocity) < 1e-10) velocity = 0;
  return { angle: angle + velocity * dt, velocity };
}
