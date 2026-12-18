import type { Star } from "./physics/Physics";
import type { EnergyField } from "./schemas/sun";

export const STANDARD_SUN = {
  radius: 35,
  shoulder: 55,
  damageReach: 100,
  damagePeak: 1.5,
  collectionPeak: 7.5,
  outerFraction: 0.1,
} as const;

export function fieldRate(distance: number, field: EnergyField): number {
  if (distance > field.reach) return 0;
  if (distance <= field.shoulder) return field.peak;
  const midpoint = field.midpoint;
  const innerDistance =
    midpoint && distance > midpoint.distance
      ? midpoint.distance
      : field.shoulder;
  const innerFraction =
    midpoint && distance > midpoint.distance ? midpoint.fraction : 1;
  const outerDistance =
    midpoint && distance <= midpoint.distance ? midpoint.distance : field.reach;
  const outerFraction =
    midpoint && distance <= midpoint.distance
      ? midpoint.fraction
      : field.outerFraction;
  const fraction = (distance - innerDistance) / (outerDistance - innerDistance);
  return (
    field.peak * (innerFraction + fraction * (outerFraction - innerFraction))
  );
}
export function solarField(star: Star): EnergyField {
  if (star.collectionField) return star.collectionField;
  return {
    reach: star.influenceRadius,
    shoulder: STANDARD_SUN.shoulder,
    peak: STANDARD_SUN.collectionPeak,
    outerFraction: STANDARD_SUN.outerFraction,
  };
}
export function solarCollectionRate(
  distance: number,
  star: Star,
  collectors = 1,
) {
  return fieldRate(distance, solarField(star)) * collectors;
}
export function solarDamageRate(distance: number, star?: Star) {
  return fieldRate(
    distance,
    star?.damageField ?? {
      reach: STANDARD_SUN.damageReach,
      shoulder: STANDARD_SUN.shoulder,
      peak: STANDARD_SUN.damagePeak,
      outerFraction: 0,
    },
  );
}
