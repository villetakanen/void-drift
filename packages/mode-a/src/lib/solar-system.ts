import type { Planet, Star } from "@void-drift/core";
import {
  assignPlanetSystemPositions,
  CAMERA_ARENA_RADIUS,
  initializePlanets,
  PLANET_TYPES,
  Vec2,
} from "@void-drift/core";
import { createStar } from "./game-loop";
import {
  applyHabitableGravity,
  HABITABLE_TRAVEL_SPEED,
  habitableAppearance,
  habitableOrbit,
  habitableRadius,
} from "./habitable-world";
import { applyMercurialGravity, MERCURIAL_ROCK_RADIUS } from "./mercurial-rock";
import { SolarSystemGenerationSchema } from "./schemas/solar-system";
import { ATMOSPHERE_TUNING, GRAVITY_TUNING } from "./tuning";
import {
  applyYellowFamilyProfile,
  YELLOW_FAMILY_RADIUS,
  yellowFamilyRadius,
} from "./yellow-star-family";

export interface SolarSystem {
  star: Star;
  planets: Planet[];
}

// Generated-world tuning is independent of the fixed Practice orbit.
const GENERATED_MERCURIAL_REFERENCE_ORBIT = 758.75;
const GENERATED_MERCURIAL_TRAVEL_SPEED = 4;
const OUTER_MERCURIAL_ID = "outer-mercurial";
const OUTER_MERCURIAL_SURFACE_GAP = 292.76 * 2.5;

/** Independent seeded stream for the generated mineral-rock radius. */
export function mercurialRadius(seed: number): number {
  let value = (seed ^ 0x6d2b79f5) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b) >>> 0;
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35) >>> 0;
  value = (value ^ (value >>> 16)) >>> 0;
  return (
    MERCURIAL_ROCK_RADIUS.min +
    (value / 4294967296) *
      (MERCURIAL_ROCK_RADIUS.max - MERCURIAL_ROCK_RADIUS.min)
  );
}

/** Orbit containing the whole body between the actual fields, with 1u clearance. */
export function mercurialOrbit(
  starRadius: number,
  danger: number,
  collection: number,
  radius: number,
): number {
  if (
    ![starRadius, danger, collection, radius].every(Number.isFinite) ||
    starRadius <= 0 ||
    danger <= 0 ||
    collection <= 0 ||
    radius <= 0
  ) {
    throw new Error("Invalid mercurial placement fields or radius");
  }
  const min = danger + radius + 1;
  const max = collection - radius - 1;
  if (min > max)
    throw new Error("No room for mercurial orbit between Sun fields");
  return Math.max(
    min,
    Math.min(
      max,
      (GENERATED_MERCURIAL_REFERENCE_ORBIT * starRadius) /
        YELLOW_FAMILY_RADIUS.reference,
    ),
  );
}

export function orbitsConflict(
  a: { orbitRadius: number; radius: number },
  b: { orbitRadius: number; radius: number },
): boolean {
  return Math.abs(a.orbitRadius - b.orbitRadius) <= a.radius + b.radius + 1;
}

function outerMercurialRadius(seed: number): number {
  return mercurialRadius(seed ^ 0x4f1bbcdc);
}

/** Builds the shared seeded system for Survival, Derelicts and Gauntlet. */
export function generateSolarSystem(input: unknown): SolarSystem {
  const { seed, centerX, centerY } = SolarSystemGenerationSchema.parse(input);
  const star = createStar("G", centerX, centerY);
  applyYellowFamilyProfile(star, yellowFamilyRadius(seed), GRAVITY_TUNING);
  const stock = initializePlanets(centerX, centerY);
  const moon = stock.find((planet) => planet.id === "moon");
  if (!moon) throw new Error("No moon in configured planet roster");
  moon.radius = mercurialRadius(seed);
  moon.orbitRadius = mercurialOrbit(
    star.radius,
    star.damageField?.reach ?? NaN,
    star.collectionField?.reach ?? NaN,
    moon.radius,
  );
  moon.orbitSpeed = GENERATED_MERCURIAL_TRAVEL_SPEED / moon.orbitRadius;
  delete moon.displayName;
  const planets = [moon];
  const source = stock.find((p) => p.id === "gas");
  if (!source) throw new Error("No source for Habitable world");
  const habitable: Planet = {
    ...source,
    id: "habitable",
    displayName: undefined,
    type: "habitable",
    color: PLANET_TYPES.habitable.color,
    radius: habitableRadius(seed),
    atmosphere: { ...ATMOSPHERE_TUNING.habitable },
    habitable: habitableAppearance(seed),
  };
  habitable.orbitRadius = habitableOrbit(
    star,
    habitable.radius,
    ATMOSPHERE_TUNING.habitable.depth,
    planets,
  );
  habitable.orbitSpeed = HABITABLE_TRAVEL_SPEED / habitable.orbitRadius;
  applyHabitableGravity(habitable);
  planets.push(habitable);
  const outerRadius = outerMercurialRadius(seed);
  const habitableOuterEdge =
    habitable.orbitRadius +
    habitable.radius +
    (habitable.atmosphere?.depth ?? 0);
  const outerOrbit =
    habitableOuterEdge + OUTER_MERCURIAL_SURFACE_GAP + outerRadius;
  if (outerOrbit + outerRadius >= CAMERA_ARENA_RADIUS)
    throw new Error("No room for outer Mercurial inside the warp boundary");
  const outer: Planet = {
    ...moon,
    id: OUTER_MERCURIAL_ID,
    pos: new Vec2(centerX, centerY),
    orbitCenter: new Vec2(centerX, centerY),
    radius: outerRadius,
    orbitRadius: outerOrbit,
    orbitSpeed: GENERATED_MERCURIAL_TRAVEL_SPEED / outerOrbit,
    orbitAngle: habitable.orbitAngle + (2 * Math.PI) / 3,
    color: PLANET_TYPES.outerMercurial.color,
    type: "outer-mercurial",
  };
  planets.push(outer);
  for (const candidate of stock) {
    if (candidate === moon || candidate === source) continue;
    if (
      candidate.orbitRadius > habitable.orbitRadius &&
      planets.every(
        (p) =>
          !orbitsConflict(candidate, {
            orbitRadius: p.orbitRadius,
            radius: p.radius + (p.atmosphere?.depth ?? 0),
          }),
      )
    )
      planets.push(candidate);
  }
  const phase = ((seed % 360) / 180) * Math.PI;

  for (const planet of planets) {
    planet.orbitAngle += phase;
    planet.pos.set(
      centerX + Math.cos(planet.orbitAngle) * planet.orbitRadius,
      centerY + Math.sin(planet.orbitAngle) * planet.orbitRadius,
    );
    if (planet === moon || planet === outer) {
      applyMercurialGravity(planet);
      continue;
    }
    if (planet === habitable) continue;
    const mass = GRAVITY_TUNING.planetMass[planet.id ?? ""];
    if (mass === undefined)
      throw new Error(`No mass for planet ${planet.id ?? "(no id)"}`);
    planet.massWell = {
      mass,
      cutoff: GRAVITY_TUNING.cutoff,
      falloff: GRAVITY_TUNING.falloff,
    };
  }

  assignPlanetSystemPositions(planets);
  return { star, planets };
}
