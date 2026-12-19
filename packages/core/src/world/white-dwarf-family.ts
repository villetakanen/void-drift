import {
  massWellPull,
  massWellReach,
  type Star,
  StarWorldHudIdentitySchema,
} from "../lib/physics/Physics";
import { EnergyFieldSchema } from "../lib/schemas/sun";
import type { GravityTuning } from "./gravity";

const anchors = [
  {
    t: 0,
    reference: 32,
    radius: 159.7,
    mass: 3150,
    temperature: 7500,
    charge: 200,
    hazard: 150,
    safe: 5.5,
    peak: 7.5,
    exposure: 1.5,
  },
  {
    t: 0.55,
    reference: 20,
    radius: 123.3,
    mass: 5350,
    temperature: 25000,
    charge: 220,
    hazard: 185,
    safe: 9,
    peak: 12,
    exposure: 2.6,
  },
  {
    t: 1,
    reference: 12,
    radius: 99,
    mass: 7100,
    temperature: 45000,
    charge: 240,
    hazard: 220,
    safe: 11,
    peak: 15,
    exposure: 3.5,
  },
] as const;

/** Prepare the DA7–DA1 family; t is normalized, with Sirius B at 0.55. */
export function applyWhiteDwarfProfile(
  star: Star,
  t: number,
  tuning: GravityTuning,
): void {
  if (!Number.isFinite(t) || t < 0 || t > 1)
    throw new RangeError("White dwarf parameter must be between 0 and 1");
  const a = t <= 0.55 ? anchors[0] : anchors[1];
  const b = t <= 0.55 ? anchors[1] : anchors[2];
  const f = (t - a.t) / (b.t - a.t);
  const lerp = (x: number, y: number) => x + (y - x) * f;
  const reference = lerp(a.reference, b.reference);
  const radius = lerp(a.radius, b.radius);
  const mass = lerp(a.mass, b.mass);
  const temperature = lerp(a.temperature, b.temperature);
  const charge = radius + lerp(a.charge, b.charge);
  const hazard = radius + lerp(a.hazard, b.hazard);
  const safe = lerp(a.safe, b.safe);
  const peak = lerp(a.peak, b.peak);
  const delta = radius - reference;
  const baseReach = massWellReach(mass, tuning.cutoff, tuning.falloff);
  const extendedReach = reference + 1.4 * (baseReach - reference);
  const cutoff = massWellPull(extendedReach, mass, tuning.falloff);

  star.type = "D";
  star.appearance = "white-dwarf";
  star.temperature = temperature;
  star.radius = radius;
  star.mass = mass;
  star.massWell = { mass, cutoff, falloff: tuning.falloff, radiusDelta: delta };
  star.influenceRadius = massWellReach(mass, cutoff, tuning.falloff, delta);
  star.denomination = StarWorldHudIdentitySchema.parse({
    denomination: `DA${Math.round(50400 / temperature)}`,
  }).denomination;
  star.designation = star.denomination;
  star.collectionField = EnergyFieldSchema.parse({
    reach: charge,
    shoulder: radius,
    peak,
    outerFraction: (safe * 0.1) / peak,
    midpoint: { distance: hazard, fraction: safe / peak },
  });
  star.damageField = EnergyFieldSchema.parse({
    reach: hazard,
    shoulder: radius,
    peak: lerp(a.exposure, b.exposure),
    outerFraction: 0,
  });
}
