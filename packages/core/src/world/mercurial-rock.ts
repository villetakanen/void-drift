import type { Planet } from "../lib/physics/Physics";
import type { GravityTuning } from "./gravity";

/** Accepted airless mineral-rock family; radii in world units, not diameters. */
export const MERCURIAL_ROCK_RADIUS = {
  min: 24,
  practice: 40.5,
  max: 54,
} as const;

/** Shared surface turn for the mercurial family, independent of orbit. */
export const MERCURIAL_ROCK_SPIN_SECONDS = 31.3;
export const PRACTICE_MERCURY_SPIN_SECONDS = MERCURIAL_ROCK_SPIN_SECONDS;

/** Fixed core plus a smaller radius-dependent outer contribution. */
export function mercurialMass(
  radius: number,
  profile: GravityTuning["mercurial"],
  seasonal = false,
): number {
  const reference = seasonal ? radius : radius / 1.5;
  if (!Number.isFinite(reference) || reference < 16 || reference > 36)
    throw new Error("Mercurial radius outside family range");
  return (
    profile.referenceMass *
    (profile.coreFraction +
      (1 - profile.coreFraction) * (reference / profile.referenceRadius) ** 2)
  );
}

/** Body, physics and gravity HUD share the same radius-calibrated mass. */
export function applyMercurialGravity(
  planet: Planet,
  tuning: GravityTuning,
  seasonal = false,
): void {
  const mass = mercurialMass(planet.radius, tuning.mercurial, seasonal);
  planet.mass = mass;
  planet.massWell = {
    mass,
    cutoff: tuning.cutoff,
    falloff: tuning.falloff,
    ...(seasonal ? {} : { radiusDelta: planet.radius - planet.radius / 1.5 }),
  };
}
