import { Vec2 } from "@void-drift/core";
import {
  AHK_CHASSIS,
  AHK_LOADOUT,
  ASSEMBLED_ION_DEFAULTS,
  advanceDroneAngle,
  applyBuildEngines,
  buildMounts,
  buildStats,
  CHASSIS,
  DRONE_BODY,
  defaultLoadout,
  EngineIdSchema,
  engineImpulse,
  type FlightLoadout,
  fittedParts,
  ION_REFERENCE_MASS,
  type Loadout,
  LoadoutSchema,
  PARTS,
  type PartId,
  PLAYER_ROSTER,
  SHIP_IDENTITY,
  STEP,
  SUBSTEP_COUNT,
  SUBSTEP_DT,
  slotAccepts,
  starterLoadout,
} from "@void-drift/mode-a";

export const movementBurnTimes = [0.25, 0.5, 1, 2] as const;

/** Numbered footnotes shown under the table; rows point at them by number. */
export const movementFootnotes = [
  {
    mark: 1,
    text: "Flips to the opposite edge unless committed to departure; depleted energy commits it to warp out permanently.",
  },
  {
    mark: 2,
    text: "Synthetic: production fitting requires a different Light ion arrangement.",
  },
  {
    mark: 3,
    text: "Synthetic: the body does not support fitting a Light ion.",
  },
  {
    mark: 4,
    text: "Built-in drone stabilizers alone.",
  },
  {
    mark: 5,
    text: "Initial drift and spin come from the encounter.",
  },
] as const;
export type MovementFootnoteMark = (typeof movementFootnotes)[number]["mark"];

export interface MovementComparisonRow {
  id: string;
  name: string;
  chassis?: FlightLoadout["chassis"];
  mass: number | string;
  baseSpeed: number | string;
  turn: number | string;
  allLightIonCeiling: number | string;
  allFissionCeiling: number | string;
  initialAcceleration: number | string;
  burnSpeeds: readonly number[] | string;
  boundary: string;
  /** Footnote numbers for the speed, turn, IonC and Warp readings. */
  marks: Partial<
    Record<"speed" | "turn" | "ion" | "boundary", MovementFootnoteMark>
  >;
}

const dt = SUBSTEP_DT;
const body = () => ({
  pos: new Vec2(0, 0),
  vel: new Vec2(0, 0),
  acc: new Vec2(0, 0),
  rotation: 0,
  radius: 1,
});

function measureIonBurn(mass: number, baseSpeed: number) {
  const ship = body();
  const acceleration =
    (ASSEMBLED_ION_DEFAULTS.acceleration *
      ION_REFERENCE_MASS *
      (PARTS.ion.ion?.strength ?? 0)) /
    (mass + PARTS.ion.mass);
  const ceiling = baseSpeed + PARTS.ion.speedContribution;
  let initialAcceleration = 0;
  const burnSpeeds: number[] = [];
  const lastTick = Math.round(
    movementBurnTimes[movementBurnTimes.length - 1] / STEP,
  );
  for (let tick = 1; tick <= lastTick; tick++) {
    for (let substep = 0; substep < SUBSTEP_COUNT; substep++) {
      engineImpulse(ship, 0, acceleration, ceiling, dt);
      if (tick === 1 && substep === 0)
        initialAcceleration = ship.vel.mag() / dt;
    }
    if (movementBurnTimes.some((time) => Math.round(time / STEP) === tick))
      burnSpeeds.push(ship.vel.mag());
  }

  return { initialAcceleration, burnSpeeds };
}

function ceiling(build: Loadout, engine: "ion" | "fusion") {
  const fitted = {
    ...build,
    side: engine,
    hull: [...build.hull],
    aft: [...build.aft],
  };
  if (fitted.chassis === "corvette-mk1") fitted.side2 = engine;
  for (const mount of buildMounts(fitted)) {
    if (mount.group !== "side" && slotAccepts(mount.type, "E"))
      fitted[mount.group][mount.index] = engine;
  }
  return buildStats(LoadoutSchema.parse(fitted)).poweredCruiseCeiling;
}

function measure(build: FlightLoadout): MovementComparisonRow {
  const hostile = build.chassis === "ahk-mk1";
  const chassis = hostile ? AHK_CHASSIS : CHASSIS[build.chassis];
  const mass = chassis.mass;
  const baseSpeed = chassis.baseSpeed;
  const { initialAcceleration, burnSpeeds } = measureIonBurn(mass, baseSpeed);

  // Keep the loadout valid while suppressing main engines and using bare mass.
  const bare = { ...build, stabilizers: true as const };
  const stats = { ...buildStats(bare), mass, poweredCruiseCeiling: baseSpeed };
  const turnBody = body();
  const motion = { velocity: 0 };
  // Positive rotation is clockwise in screen coordinates.
  const input = { leftThruster: true, rightThruster: false, fire: false };
  applyBuildEngines(
    turnBody,
    bare,
    input,
    dt,
    true,
    {},
    1,
    motion,
    ASSEMBLED_ION_DEFAULTS,
    PARTS,
    stats,
    false,
  );
  if (motion.velocity < 0)
    throw new Error(
      `No clockwise stabilizer acceleration for ${build.chassis}`,
    );
  const maxTurn =
    ((stats.maxTurn ?? ASSEMBLED_ION_DEFAULTS.maxTurn) * Math.PI) / 180;
  const steps =
    motion.velocity === 0 ? 0 : Math.ceil(maxTurn / motion.velocity);
  for (let i = 0; i < steps; i++)
    applyBuildEngines(
      turnBody,
      bare,
      input,
      dt,
      true,
      {},
      1,
      motion,
      ASSEMBLED_ION_DEFAULTS,
      PARTS,
      stats,
      false,
    );
  if (motion.velocity !== 0 && motion.velocity !== maxTurn)
    throw new Error(
      `Stabilizers did not reach turn limit for ${build.chassis}`,
    );
  const unsupportedMount =
    fittedParts(build).filter((part) => part === "ion").length !== 1;
  return {
    id: build.chassis,
    name: hostile
      ? "A/H-K Mk.1 (hostile)"
      : SHIP_IDENTITY[build.chassis].shortName,
    chassis: build.chassis,
    mass,
    baseSpeed,
    turn: (Math.abs(motion.velocity) * 180) / Math.PI,
    allLightIonCeiling: hostile ? "Fixed fitting" : ceiling(build, "ion"),
    allFissionCeiling: hostile ? "Fixed fitting" : ceiling(build, "fusion"),
    initialAcceleration,
    burnSpeeds,
    boundary: hostile ? "Flip/Warp" : "Flip",
    marks: hostile
      ? { ion: 3, boundary: 1 }
      : unsupportedMount
        ? { ion: 2 }
        : {},
  };
}

function measureDrone(): MovementComparisonRow {
  const { initialAcceleration, burnSpeeds } = measureIonBurn(
    DRONE_BODY.mass,
    DRONE_BODY.baseSpeed,
  );

  let motion = { angle: 0, velocity: 0 };
  const maxTurn = (DRONE_BODY.maxTurn * Math.PI) / 180;
  while (motion.velocity < maxTurn) {
    const next = advanceDroneAngle(motion.angle, motion.velocity, 1, dt);
    if (next.velocity <= motion.velocity)
      throw new Error("Drone turn did not reach its limit");
    motion = next;
  }
  return {
    id: "drone",
    name: "Drone",
    mass: DRONE_BODY.mass,
    baseSpeed: DRONE_BODY.baseSpeed,
    turn: (motion.velocity * 180) / Math.PI,
    allLightIonCeiling: "No engine fitting",
    allFissionCeiling: "No engine fitting",
    initialAcceleration,
    burnSpeeds,
    boundary: "Flip",
    marks: { turn: 4, ion: 3 },
  };
}

type MassRoster = Pick<
  typeof PLAYER_ROSTER,
  "ids" | "chassisClass" | "partClass"
>;

/** Physical fittings and ranked reference regressions for the active release. */
export function movementMassPlot(roster: MassRoster = PLAYER_ROSTER) {
  const eligible = (Object.keys(PARTS) as PartId[]).filter(
    (id) => roster.partClass(id) === "scored",
  );
  const engines = eligible.filter((id) => EngineIdSchema.safeParse(id).success);
  const lightest = engines.reduce((a, b) =>
    PARTS[a].mass <= PARTS[b].mass ? a : b,
  );
  const heaviest = engines.reduce((a, b) =>
    PARTS[a].mass >= PARTS[b].mass ? a : b,
  );
  const lightEngine = EngineIdSchema.parse(lightest);
  const heavyEngine = EngineIdSchema.parse(heaviest);
  const ships = roster.ids.map((id) => {
    const base = defaultLoadout(id);
    const minimum = {
      ...base,
      side: lightEngine,
      hull: [...base.hull],
      aft: [...base.aft],
    };
    if (id === "corvette-mk1") minimum.side2 = null;
    if (id === "fiddler") minimum.aft.fill(lightEngine);
    const maximum = {
      ...base,
      side: heavyEngine,
      hull: [...base.hull],
      aft: [...base.aft],
    };
    if (id === "corvette-mk1") maximum.side2 = heavyEngine;
    for (const mount of buildMounts(maximum)) {
      if (mount.group === "side") continue;
      const candidates = eligible.filter((part) =>
        slotAccepts(mount.type, PARTS[part].category),
      );
      if (!candidates.length)
        throw new Error(`No ranked part for ${id}:${mount.key}`);
      maximum[mount.group][mount.index] = candidates.reduce((a, b) =>
        PARTS[a].mass >= PARTS[b].mass ? a : b,
      );
    }
    const releaseClass = roster.chassisClass(id);
    if (releaseClass !== "scored" && releaseClass !== "preview")
      throw new Error(`Missing release class for ${id}`);
    return {
      id,
      name: SHIP_IDENTITY[id].shortName,
      releaseClass,
      slots: buildMounts(base).length,
      bareMass: CHASSIS[id].mass,
      lightestFlyableMass: buildStats(LoadoutSchema.parse(minimum)).mass,
      starterMass: buildStats(starterLoadout(id)).mass,
      heaviestRankedMass: buildStats(LoadoutSchema.parse(maximum)).mass,
    };
  });
  const ranked = ships.filter((ship) => ship.releaseClass === "scored");
  const minSlots = Math.min(...ships.map((ship) => ship.slots));
  const maxSlots = Math.max(...ships.map((ship) => ship.slots));
  const fit = (key: "lightestFlyableMass" | "heaviestRankedMass") => {
    const meanX =
      ranked.reduce((sum, ship) => sum + ship.slots, 0) / ranked.length;
    const meanY =
      ranked.reduce((sum, ship) => sum + ship[key], 0) / ranked.length;
    const variance = ranked.reduce(
      (sum, ship) => sum + (ship.slots - meanX) ** 2,
      0,
    );
    if (!variance) return null;
    const slope =
      ranked.reduce(
        (sum, ship) => sum + (ship.slots - meanX) * (ship[key] - meanY),
        0,
      ) / variance;
    return { slope, intercept: meanY - slope * meanX };
  };
  return {
    ships,
    minSlots,
    maxSlots,
    minTrend: fit("lightestFlyableMass"),
    maxTrend: fit("heaviestRankedMass"),
  };
}

export const movementComparisonRows: readonly MovementComparisonRow[] = [
  ...PLAYER_ROSTER.ids.map((id) => measure(defaultLoadout(id))),
  measure(AHK_LOADOUT),
  measureDrone(),
  {
    id: "derelict",
    name: "Intact Derelict",
    mass: "Missing mass",
    baseSpeed: "Passive drift",
    turn: "No stabilizers",
    allLightIonCeiling: "No engine",
    allFissionCeiling: "No engine",
    initialAcceleration: "No engine",
    burnSpeeds: "No engine",
    boundary: "Warp",
    marks: { speed: 5 },
  },
];
