import {
  CURRENT_ARENA_RADIUS,
  HabitableAppearanceSchema,
  type Planet,
  type Star,
} from "../lib/physics/Physics";
import type { GravityTuning } from "./gravity";

const referenceRadius = 27 * (1 + (6371 / 2440 - 1) / 3);

export const HABITABLE_RADIUS = {
  reference: 1.5 * referenceRadius,
  min: 1.5 * 0.8 * referenceRadius,
  max: 1.5 * 1.2 * referenceRadius,
} as const;
export const HABITABLE_SPIN_SECONDS = 93.9;
export const HABITABLE_CLOUD_SPIN_SECONDS = 46.95;
export const HABITABLE_CLOUD_HEIGHT = 2 / 5;
export const HABITABLE_TRAVEL_SPEED = (4 * 29.78) / 47.4;

/** Dedicated streams keep new radius/material choices off existing random state. */
function sample(seed: number, salt: number) {
  let value = (seed ^ salt) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b) >>> 0;
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35) >>> 0;
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}
export function habitableRadius(seed: number, seasonal = false) {
  const min = 0.8 * referenceRadius;
  const max = 1.2 * referenceRadius;
  const radius = min + sample(seed, 0x2a8d61f3) * (max - min);
  return seasonal ? radius : radius * 1.5;
}
export function habitableAppearance(seed: number) {
  return HabitableAppearanceSchema.parse({
    ground: ["archipelago", "violet"][Math.floor(sample(seed, 0x716c4b29) * 2)],
    clouds: ["fronts", "cover-20", "cover-40"][
      Math.floor(sample(seed, 0x3d95ae17) * 3)
    ],
  });
}
export function habitableMass(
  radius: number,
  profile: GravityTuning["habitable"],
  seasonal = false,
) {
  const reference = seasonal ? radius : radius / 1.5;
  if (
    !Number.isFinite(reference) ||
    reference < 0.8 * referenceRadius ||
    reference > 1.2 * referenceRadius
  )
    throw new Error("Habitable radius must lie within ±20% of Earth");
  return (
    profile.referenceMass *
    (profile.coreFraction +
      ((1 - profile.coreFraction) * reference) / profile.referenceRadius)
  );
}
export function applyHabitableGravity(
  planet: Planet,
  tuning: GravityTuning,
  seasonal = false,
) {
  const mass = habitableMass(planet.radius, tuning.habitable, seasonal);
  planet.mass = mass;
  planet.massWell = {
    mass,
    cutoff: tuning.cutoff,
    falloff: tuning.falloff,
    ...(seasonal ? {} : { radiusDelta: planet.radius - planet.radius / 1.5 }),
  };
}

/** Entire air envelope stays outside charging and all preceding bodies. */
export function habitableOrbit(
  star: Star,
  radius: number,
  depth: number,
  inner: readonly Planet[] = [],
  arenaRadius = CURRENT_ARENA_RADIUS,
  seasonal = false,
) {
  const reference = seasonal ? radius : radius / 1.5;
  if (
    !Number.isFinite(reference) ||
    reference < 0.8 * referenceRadius ||
    reference > 1.2 * referenceRadius
  )
    throw new Error("Habitable radius must lie within ±20% of Earth");
  const collection = star.collectionField?.reach;
  if (
    !collection ||
    !Number.isFinite(collection) ||
    !Number.isFinite(depth) ||
    depth < 0
  )
    throw new Error("Invalid Habitable placement fields");
  const extent = radius + depth;
  const orbit = Math.max(
    (258 * 149.6) / 57.9,
    collection + extent + 1,
    ...inner.map(
      (p) => p.orbitRadius + p.radius + (p.atmosphere?.depth ?? 0) + extent + 1,
    ),
  );
  if (orbit + extent >= arenaRadius)
    throw new Error("No room for Habitable world inside the warp boundary");
  return orbit;
}
