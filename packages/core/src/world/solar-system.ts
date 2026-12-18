import { PLANET_TYPES } from "../lib/config";
import {
  CURRENT_ARENA_RADIUS,
  massWellReach,
  type Planet,
  type Star,
  Vec2,
} from "../lib/physics/Physics";
import {
  assignPlanetSystemPositions,
  initializePlanets,
} from "../lib/physics/planets";
import type { GravityTuning } from "./gravity";
import {
  applyHabitableGravity,
  HABITABLE_TRAVEL_SPEED,
  habitableAppearance,
  habitableOrbit,
  habitableRadius,
} from "./habitable-world";
import {
  applyMercurialGravity,
  MERCURIAL_ROCK_RADIUS,
  mercurialMass,
} from "./mercurial-rock";
import {
  SolarSystemGenerationSchema,
  StockPlanetPlacementSchema,
} from "./solar-system-schema";
import { applyWhiteDwarfProfile } from "./white-dwarf-family";
import {
  applyYellowFamilyProfile,
  starReferenceRadius,
  yellowFamilyRadius,
} from "./yellow-star-family";

export interface SolarSystem {
  star: Star;
  planets: Planet[];
}

// Generated-world tuning is independent of the fixed Practice orbit.
const GENERATED_MERCURIAL_REFERENCE_ORBIT = 258;
const GENERATED_MERCURIAL_TRAVEL_SPEED = 4;
const OUTER_MERCURIAL_ID = "outer-mercurial";

/** Independent seeded stream for the generated mineral-rock radius. */
export function mercurialRadius(seed: number, seasonal = false): number {
  let value = (seed ^ 0x6d2b79f5) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b) >>> 0;
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35) >>> 0;
  value = (value ^ (value >>> 16)) >>> 0;
  const min = seasonal ? 16 : MERCURIAL_ROCK_RADIUS.min;
  const max = seasonal ? 36 : MERCURIAL_ROCK_RADIUS.max;
  return min + (value / 4294967296) * (max - min);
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
    Math.min(max, (GENERATED_MERCURIAL_REFERENCE_ORBIT * starRadius) / 70),
  );
}

export function orbitsConflict(
  a: { orbitRadius: number; radius: number },
  b: { orbitRadius: number; radius: number },
): boolean {
  return Math.abs(a.orbitRadius - b.orbitRadius) <= a.radius + b.radius + 1;
}

function outerMercurialRadius(seed: number, seasonal: boolean): number {
  return mercurialRadius(seed ^ 0x4f1bbcdc, seasonal);
}

export interface SolarSystemConfig {
  createStar: (x: number, y: number) => Star;
  gravity: GravityTuning;
  atmosphere: NonNullable<Planet["atmosphere"]>;
  arenaRadius?: number;
  initializePlanets?: (x: number, y: number) => Planet[];
}

function sampleOrbit(
  seed: number,
  salt: number,
  min: number,
  max: number,
): number {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min > max)
    throw new Error("No room for procedural orbit");
  let value = (seed ^ salt) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b) >>> 0;
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35) >>> 0;
  return min + (((value ^ (value >>> 16)) >>> 0) / 4294967296) * (max - min);
}

/** Current-rules procedural layout. */
function proceduralSystem(
  seed: number,
  centerX: number,
  centerY: number,
  config: SolarSystemConfig,
  starSelection: "seeded" | "sirius-b" | "yellow",
): SolarSystem {
  const tuning = config.gravity;
  const arena = config.arenaRadius ?? CURRENT_ARENA_RADIUS;
  if (!Number.isFinite(arena) || arena <= 10)
    throw new Error("Invalid warp radius");
  const star = config.createStar(centerX, centerY);
  applyYellowFamilyProfile(star, yellowFamilyRadius(seed), tuning);
  const stock = (config.initializePlanets ?? initializePlanets)(
    centerX,
    centerY,
  );
  for (const planet of stock) StockPlanetPlacementSchema.parse(planet);
  const moon = stock.find((planet) => planet.id === "moon");
  const source = stock.find((planet) => planet.id === "gas");
  if (!moon || !source) throw new Error("Missing procedural planet source");
  moon.radius = mercurialRadius(seed);
  delete moon.displayName;
  applyMercurialGravity(moon, tuning);
  const outer: Planet = {
    ...moon,
    id: OUTER_MERCURIAL_ID,
    pos: new Vec2(centerX, centerY),
    orbitCenter: new Vec2(centerX, centerY),
    radius: outerMercurialRadius(seed, false),
    color: PLANET_TYPES.outerMercurial.color,
    type: "outer-mercurial",
  };
  applyMercurialGravity(outer, tuning);
  const reach = (planet: Planet) => {
    const well = planet.massWell;
    if (!well) throw new Error("Missing gravity well");
    return massWellReach(
      well.mass,
      well.cutoff,
      well.falloff,
      well.radiusDelta,
    );
  };
  const innerReach = reach(moon);
  const outerReach = reach(outer);
  const danger = star.damageField?.reach ?? NaN;
  const charge = star.collectionField?.reach ?? NaN;
  const minInner = danger + moon.radius + 1;
  const maxInner = charge - moon.radius - 1;
  const minSeparation =
    Math.max(moon.radius + outerReach, outer.radius + innerReach) + 1;
  const maxOuter = Math.min(
    charge - outer.radius - 1,
    star.influenceRadius - outerReach,
  );
  const maxPairInner = Math.min(maxInner, star.influenceRadius - innerReach);
  const maxSeparation = Math.min(
    innerReach + outerReach - 1e-6,
    maxOuter - minInner,
  );
  const pair =
    Number.isFinite(maxPairInner) &&
    maxPairInner >= minInner &&
    maxSeparation >= minSeparation &&
    sampleOrbit(seed, 0x7d39a10b, 0, 1) < 0.5;
  const dwarf =
    starSelection === "sirius-b" ||
    (starSelection === "seeded" && sampleOrbit(seed, 0x116c482d, 0, 1) < 0.5);
  const planets: Planet[] = [];
  if (dwarf) {
    applyWhiteDwarfProfile(
      star,
      starSelection === "sirius-b" ? 0.55 : sampleOrbit(seed, 0x83a957ef, 0, 1),
      tuning,
    );
    if (starSelection === "sirius-b") star.name = "Sirius B";
  } else {
    // Validate and place the inner slots only for the actual G system.
    mercurialOrbit(starReferenceRadius(star), danger, charge, moon.radius);
    planets.push(moon);
  }
  if (!dwarf && pair) {
    const separation = sampleOrbit(
      seed,
      0xb621c48d,
      minSeparation,
      maxSeparation,
    );
    moon.orbitRadius = sampleOrbit(
      seed,
      0xf32a7195,
      minInner,
      Math.min(maxPairInner, maxOuter - separation),
    );
    outer.orbitRadius = moon.orbitRadius + separation;
    planets.push(outer);
  } else if (!dwarf) {
    moon.orbitRadius = sampleOrbit(seed, 0x924ea37b, minInner, maxInner);
  }
  let mercurials = pair ? 1 : 0;
  let habitables = 0;
  const outside: Planet[] = [];
  for (let slot = 0; slot < (pair ? 1 : 2); slot++) {
    const drawSeed = Math.floor(
      sampleOrbit(seed, slot === 0 ? 0x38ec671a : 0x9c215db7, 0, 4294967296),
    );
    const useHabitable =
      sampleOrbit(seed, slot === 0 ? 0x2d0bfa49 : 0x5ca4b83f, 0, 1) < 0.5;
    let planet: Planet;
    if (useHabitable) {
      habitables++;
      planet = {
        ...source,
        id: habitables === 1 ? "habitable" : `habitable-${habitables}`,
        pos: new Vec2(centerX, centerY),
        orbitCenter: new Vec2(centerX, centerY),
        displayName: undefined,
        type: "habitable",
        color: PLANET_TYPES.habitable.color,
        radius: habitableRadius(drawSeed),
        atmosphere: { ...config.atmosphere },
        habitable: habitableAppearance(drawSeed),
      };
      applyHabitableGravity(planet, tuning);
    } else {
      mercurials++;
      planet = {
        ...moon,
        id:
          mercurials === 1
            ? OUTER_MERCURIAL_ID
            : `${OUTER_MERCURIAL_ID}-${mercurials}`,
        pos: new Vec2(centerX, centerY),
        orbitCenter: new Vec2(centerX, centerY),
        radius: outerMercurialRadius(drawSeed, false),
        color: PLANET_TYPES.outerMercurial.color,
        type: "outer-mercurial",
      };
      applyMercurialGravity(planet, tuning);
    }
    outside.push(planet);
  }
  const envelope = (planet: Planet) =>
    planet.radius + (planet.atmosphere?.depth ?? 0);
  const bounds = outside.map((planet) => ({
    min: Math.max(
      (258 * 149.6) / 57.9,
      (star.collectionField?.reach ?? NaN) + envelope(planet) + 1,
    ),
    max: arena - Math.max(reach(planet), envelope(planet)) - 1e-6,
  }));
  const spacing =
    outside.length === 2
      ? Math.max(
          envelope(outside[0]) + reach(outside[1]),
          envelope(outside[1]) + reach(outside[0]),
        ) + 1
      : 0;
  outside[0].orbitRadius = sampleOrbit(
    seed,
    0xa01b32e7,
    bounds[0].min,
    Math.min(
      bounds[0].max,
      outside.length === 2 ? bounds[1].max - spacing : bounds[0].max,
    ),
  );
  if (outside.length === 2)
    outside[1].orbitRadius = sampleOrbit(
      seed,
      0xe71456d3,
      Math.max(bounds[1].min, outside[0].orbitRadius + spacing),
      bounds[1].max,
    );
  planets.push(...outside);
  const phase = ((seed % 360) / 180) * Math.PI;
  for (const [index, planet] of planets.entries()) {
    planet.orbitSpeed =
      (planet.type === "habitable"
        ? HABITABLE_TRAVEL_SPEED
        : GENERATED_MERCURIAL_TRAVEL_SPEED) / planet.orbitRadius;
    planet.orbitAngle +=
      phase +
      (index === 0 ? 0 : sampleOrbit(seed, 0x71a60000 + index, 0, 2 * Math.PI));
    planet.pos.set(
      centerX + Math.cos(planet.orbitAngle) * planet.orbitRadius,
      centerY + Math.sin(planet.orbitAngle) * planet.orbitRadius,
    );
  }
  assignPlanetSystemPositions(planets);
  return { star, planets };
}

/** Builds the shared seeded system for Survival, Derelicts and Gauntlet. */
export function generateSolarSystem(
  input: unknown,
  config: SolarSystemConfig,
  seasonal = false,
): SolarSystem {
  if (seasonal) return fixedRosterSystem(input, config, true);
  const { seed, centerX, centerY, starSelection } =
    SolarSystemGenerationSchema.parse(input);
  return proceduralSystem(seed, centerX, centerY, config, starSelection);
}

/** Complete current-rules family roster for isolated inspection. */
export function generateSolarSystemSpecimens(
  input: unknown,
  config: SolarSystemConfig,
): SolarSystem {
  return fixedRosterSystem(input, config, false);
}

function fixedRosterSystem(
  input: unknown,
  config: SolarSystemConfig,
  seasonal: boolean,
): SolarSystem {
  const { seed, centerX, centerY } = SolarSystemGenerationSchema.parse(input);
  const GRAVITY_TUNING = config.gravity;
  const arena = config.arenaRadius ?? CURRENT_ARENA_RADIUS;
  if (!Number.isFinite(arena) || arena <= 10)
    throw new Error("Invalid warp radius");
  const star = config.createStar(centerX, centerY);
  applyYellowFamilyProfile(
    star,
    yellowFamilyRadius(seed, seasonal),
    GRAVITY_TUNING,
    seasonal,
  );
  const stock = (config.initializePlanets ?? initializePlanets)(
    centerX,
    centerY,
  );
  for (const planet of stock) StockPlanetPlacementSchema.parse(planet);
  if (!seasonal) for (const planet of stock) planet.radius *= 1.5;
  const moon = stock.find((planet) => planet.id === "moon");
  if (!moon) throw new Error("No moon in configured planet roster");
  moon.radius = mercurialRadius(seed, seasonal);
  moon.orbitRadius = mercurialOrbit(
    starReferenceRadius(star),
    star.damageField?.reach ?? NaN,
    star.collectionField?.reach ?? NaN,
    moon.radius,
  );
  moon.orbitSpeed = GENERATED_MERCURIAL_TRAVEL_SPEED / moon.orbitRadius;
  delete moon.displayName;
  const planets = [moon];
  const outerRadius = outerMercurialRadius(seed, seasonal);
  const outerMass = mercurialMass(
    outerRadius,
    GRAVITY_TUNING.mercurial,
    seasonal,
  );
  const outerReach = massWellReach(
    outerMass,
    GRAVITY_TUNING.cutoff,
    GRAVITY_TUNING.falloff,
    seasonal ? 0 : outerRadius / 3,
  );
  const innerMass = mercurialMass(
    moon.radius,
    GRAVITY_TUNING.mercurial,
    seasonal,
  );
  const innerReach = massWellReach(
    innerMass,
    GRAVITY_TUNING.cutoff,
    GRAVITY_TUNING.falloff,
    seasonal ? 0 : moon.radius / 3,
  );
  const separation =
    Math.max(moon.radius + outerReach, outerRadius + innerReach) + 1;
  // When the Sun contains both complete wells, place the pair at their nearest
  // safe radial spacing. Their fields overlap, while neither body enters the
  // other planet's well. The ordinary Sun danger/collection margins still hold.
  const pairInnerOrbit = (star.damageField?.reach ?? NaN) + moon.radius + 1;
  const outerOrbit = pairInnerOrbit + separation;
  const contained =
    Number.isFinite(star.influenceRadius) &&
    pairInnerOrbit + innerReach <= star.influenceRadius &&
    outerOrbit + outerReach <= star.influenceRadius &&
    separation < innerReach + outerReach &&
    outerOrbit + outerRadius + 1 <= (star.collectionField?.reach ?? NaN);
  const outer: Planet = {
    ...moon,
    id: OUTER_MERCURIAL_ID,
    pos: new Vec2(centerX, centerY),
    orbitCenter: new Vec2(centerX, centerY),
    radius: outerRadius,
    mass: outerMass,
    massWell: {
      mass: outerMass,
      cutoff: GRAVITY_TUNING.cutoff,
      falloff: GRAVITY_TUNING.falloff,
    },
    orbitRadius: outerOrbit,
    orbitSpeed: GENERATED_MERCURIAL_TRAVEL_SPEED / outerOrbit,
    color: PLANET_TYPES.outerMercurial.color,
    type: "outer-mercurial",
  };
  if (contained) {
    moon.orbitRadius = pairInnerOrbit;
    moon.orbitSpeed = GENERATED_MERCURIAL_TRAVEL_SPEED / pairInnerOrbit;
    planets.push(outer);
  }
  const source = stock.find((p) => p.id === "gas");
  if (!source) throw new Error("No source for Habitable world");
  const habitable: Planet = {
    ...source,
    id: "habitable",
    displayName: undefined,
    type: "habitable",
    color: PLANET_TYPES.habitable.color,
    radius: habitableRadius(seed, seasonal),
    atmosphere: { ...config.atmosphere },
    habitable: habitableAppearance(seed),
  };
  habitable.orbitRadius = habitableOrbit(
    star,
    habitable.radius,
    config.atmosphere.depth,
    planets,
    arena,
    seasonal,
  );
  habitable.orbitSpeed = HABITABLE_TRAVEL_SPEED / habitable.orbitRadius;
  applyHabitableGravity(habitable, GRAVITY_TUNING, seasonal);
  planets.push(habitable);
  if (!contained) {
    const well = habitable.massWell;
    if (!well) throw new Error("Missing Habitable gravity well");
    const habitableReach = massWellReach(
      well.mass,
      well.cutoff,
      well.falloff,
      well.radiusDelta,
    );
    // At conjunction the fields overlap by 10% of the smaller reach.
    // Separate circular orbits keep both bodies clear throughout the run.
    outer.orbitRadius =
      habitable.orbitRadius +
      habitableReach +
      outerReach -
      0.1 * Math.min(habitableReach, outerReach);
    if (
      !seasonal &&
      outer.orbitRadius - habitable.orbitRadius <=
        outer.radius + habitable.radius + config.atmosphere.depth
    )
      throw new Error("Outer Mercurial overlaps Habitable atmosphere");
    outer.orbitSpeed = GENERATED_MERCURIAL_TRAVEL_SPEED / outer.orbitRadius;
    outer.orbitAngle = habitable.orbitAngle;
    planets.push(outer);
  }
  if (outer.orbitRadius + outer.radius >= arena)
    throw new Error("No room for outer Mercurial inside the warp boundary");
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
      applyMercurialGravity(planet, GRAVITY_TUNING, seasonal);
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
      ...(seasonal ? {} : { radiusDelta: planet.radius / 3 }),
    };
  }

  const outermost = planets.reduce((a, b) =>
    a.orbitRadius > b.orbitRadius ? a : b,
  );
  const well = outermost.massWell;
  const outerExtent = well
    ? outermost.orbitRadius +
      massWellReach(well.mass, well.cutoff, well.falloff, well.radiusDelta)
    : NaN;
  if (!Number.isFinite(outerExtent) || (!seasonal && outerExtent >= arena))
    throw new Error("No room for outermost well inside the warp boundary");
  assignPlanetSystemPositions(planets);
  return { star, planets };
}
