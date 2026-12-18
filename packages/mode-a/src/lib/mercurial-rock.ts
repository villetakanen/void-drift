import type { GravityTuning, Planet } from "@void-drift/core";
import {
  applyMercurialGravity as apply,
  mercurialMass as mass,
} from "@void-drift/core";
import { GRAVITY_TUNING, PRACTICE_SYSTEM } from "./tuning";

export {
  MERCURIAL_ROCK_RADIUS,
  MERCURIAL_ROCK_SPIN_SECONDS,
  PRACTICE_MERCURY_SPIN_SECONDS,
} from "@void-drift/core";
export const PRACTICE_MERCURY_ORBIT = PRACTICE_SYSTEM.mercury.orbitRadius;
export const PRACTICE_MERCURY_TRAVEL_SPEED =
  PRACTICE_SYSTEM.mercury.travelSpeed;
export function mercurialMass(
  radius: number,
  profile: GravityTuning["mercurial"] = GRAVITY_TUNING.mercurial,
  seasonal = false,
) {
  return mass(radius, profile, seasonal);
}
export function applyMercurialGravity(
  planet: Planet,
  tuning: GravityTuning = GRAVITY_TUNING,
  seasonal = false,
) {
  return apply(planet, tuning, seasonal);
}
