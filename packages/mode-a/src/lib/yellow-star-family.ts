import {
  EnergyFieldSchema,
  MASS_WELL_G,
  MASS_WELL_G_2D,
  massWellReach,
  type Star,
  StarWorldHudIdentitySchema,
} from "@void-drift/core";
import type { GravityTuning } from "./schemas/gravity";

export const STAR_WORLD_SCALE = 3.5;

export const YELLOW_FAMILY_RADIUS = {
  min: 126,
  reference: 245,
  max: 490,
} as const;

/** The radius denomination: 245 u is G7 and the 490 u extreme is G14. */
export function yellowFamilyNumber(radius: number): number {
  return Math.round(radius / 35);
}

/** A separate deterministic stream: stellar size cannot shift encounter paths. */
export function yellowFamilyRadius(seed: number): number {
  let value = (seed ^ 0x9e3779b9) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b) >>> 0;
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35) >>> 0;
  value = (value ^ (value >>> 16)) >>> 0;
  return (
    YELLOW_FAMILY_RADIUS.min +
    (value / 4294967296) * (YELLOW_FAMILY_RADIUS.max - YELLOW_FAMILY_RADIUS.min)
  );
}

/** Applies the accepted yellow-family field relationships to one run's star. */
export function applyYellowFamilyProfile(
  star: Star,
  radius: number,
  tuning: GravityTuning,
): void {
  const s = radius / YELLOW_FAMILY_RADIUS.reference;
  const baseGravityReach = massWellReach(
    tuning.sunMass,
    tuning.cutoff,
    tuning.falloff,
  );
  const hazardReach = 100 * s * STAR_WORLD_SCALE;
  const shoulder = 55 * s * STAR_WORLD_SCALE;
  const collectionReach = baseGravityReach * s * STAR_WORLD_SCALE;
  const gravityReach = baseGravityReach * s ** 1.45 * STAR_WORLD_SCALE;
  const mass =
    tuning.falloff === "inverse"
      ? (gravityReach * tuning.cutoff) / MASS_WELL_G_2D
      : (gravityReach * gravityReach * tuning.cutoff) / MASS_WELL_G;

  star.radius = radius;
  star.mass = mass;
  star.massWell = { mass, cutoff: tuning.cutoff, falloff: tuning.falloff };
  star.influenceRadius = massWellReach(mass, tuning.cutoff, tuning.falloff);
  star.appearance = "yellow-family";
  star.denomination = StarWorldHudIdentitySchema.parse({
    denomination: `G${yellowFamilyNumber(radius)}`,
  }).denomination;
  star.designation = star.denomination;
  star.collectionField = EnergyFieldSchema.parse({
    reach: collectionReach,
    shoulder,
    peak: 7.5,
    outerFraction: 0.1,
  });
  star.damageField = EnergyFieldSchema.parse({
    reach: hazardReach,
    shoulder,
    peak: 1.5,
    outerFraction: 0,
  });
}
