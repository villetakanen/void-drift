import type { GravityTuning, Planet } from "@void-drift/core";
import {
  applyHabitableGravity as apply,
  habitableMass as mass,
} from "@void-drift/core";
import { GRAVITY_TUNING } from "./tuning";

export {
  HABITABLE_CLOUD_HEIGHT,
  HABITABLE_CLOUD_SPIN_SECONDS,
  HABITABLE_RADIUS,
  HABITABLE_SPIN_SECONDS,
  HABITABLE_TRAVEL_SPEED,
  habitableAppearance,
  habitableOrbit,
  habitableRadius,
} from "@void-drift/core";
export function habitableMass(
  radius: number,
  profile: GravityTuning["habitable"] = GRAVITY_TUNING.habitable,
  seasonal = false,
) {
  return mass(radius, profile, seasonal);
}
export function applyHabitableGravity(
  planet: Planet,
  tuning: GravityTuning = GRAVITY_TUNING,
  seasonal = false,
) {
  return apply(planet, tuning, seasonal);
}
