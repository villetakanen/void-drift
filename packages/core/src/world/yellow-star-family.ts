import {
  massWellPull,
  massWellReach,
  type Star,
  StarWorldHudIdentitySchema,
} from "../lib/physics/Physics";
import { EnergyFieldSchema } from "../lib/schemas/sun";
import type { GravityTuning } from "./gravity";

const referenceRadius = 70;
const actualRadius = (radius: number) =>
  132 + ((radius - 36) / 104) * ((132 * 140) / 78 - 132);
const originalRadius = (radius: number) =>
  36 + ((radius - 132) / ((132 * 140) / 78 - 132)) * 104;

export const YELLOW_FAMILY_RADIUS = {
  min: actualRadius(36),
  reference: actualRadius(referenceRadius),
  max: actualRadius(140),
} as const;

/** Recover the reference radius used to scale a star's fields and orbit. */
export function starReferenceRadius(star: Star): number {
  return star.radius - (star.massWell?.radiusDelta ?? 0);
}

/** The radius denomination: 70 u is G7 and the 140 u extreme is G14. */
export function yellowFamilyNumber(radius: number, seasonal = false): number {
  return Math.round((seasonal ? radius : originalRadius(radius)) / 10);
}

/** A separate deterministic stream: stellar size cannot shift encounter paths. */
export function yellowFamilyRadius(seed: number, seasonal = false): number {
  let value = (seed ^ 0x9e3779b9) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b) >>> 0;
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35) >>> 0;
  value = (value ^ (value >>> 16)) >>> 0;
  const reference = 36 + (value / 4294967296) * 104;
  return seasonal ? reference : actualRadius(reference);
}

/** Applies the accepted yellow-family field relationships to one run's star. */
export function applyYellowFamilyProfile(
  star: Star,
  radius: number,
  tuning: GravityTuning,
  seasonal = false,
): void {
  const reference = seasonal ? radius : originalRadius(radius);
  const delta = radius - reference;
  const scale = reference / referenceRadius;
  const mass = tuning.sunMass * scale ** 2.9;
  const referenceGravityReach = massWellReach(
    tuning.sunMass,
    tuning.cutoff,
    tuning.falloff,
  );

  const oldReferenceReach = massWellReach(mass, tuning.cutoff, tuning.falloff);
  const cutoff = seasonal
    ? tuning.cutoff
    : massWellPull(
        reference + 1.4 * (oldReferenceReach - reference),
        mass,
        tuning.falloff,
      );

  star.radius = radius;
  star.mass = mass;
  star.massWell = {
    mass,
    cutoff,
    falloff: tuning.falloff,
    ...(seasonal ? {} : { radiusDelta: delta }),
  };
  star.influenceRadius = massWellReach(mass, cutoff, tuning.falloff, delta);
  star.appearance = "yellow-family";
  star.denomination = StarWorldHudIdentitySchema.parse({
    denomination: `G${yellowFamilyNumber(radius, seasonal)}`,
  }).denomination;
  star.designation = star.denomination;
  star.collectionField = EnergyFieldSchema.parse({
    reach: referenceGravityReach * scale + delta,
    shoulder: 55 * scale + delta,
    peak: 7.5,
    outerFraction: 0.1,
  });
  star.damageField = EnergyFieldSchema.parse({
    reach: 100 * scale + delta,
    shoulder: 55 * scale + delta,
    peak: 1.5,
    outerFraction: 0,
  });
}
