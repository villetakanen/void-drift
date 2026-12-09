import { Vec2 } from "@void-drift/core";
import {
  AHK_CHASSIS,
  AHK_LOADOUT,
  ASSEMBLED_ION_DEFAULTS,
  advanceDroneAngle,
  applyBuildEngines,
  buildStats,
  CHASSIS,
  DRONE_BODY,
  defaultLoadout,
  engineImpulse,
  type FlightLoadout,
  fittedParts,
  ION_REFERENCE_MASS,
  PARTS,
  SHIP_IDENTITY,
  SHIP_PROFILES,
  STEP,
  SUBSTEP_COUNT,
  SUBSTEP_DT,
} from "@void-drift/mode-a";

export const movementBurnTimes = [0.25, 0.5, 1, 2] as const;

/** Numbered footnotes shown under the table; rows point at them by number. */
export const movementFootnotes = [
  {
    mark: 1,
    text: "Flips unless committed to departure; depleted energy commits it to warp out.",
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
    initialAcceleration,
    burnSpeeds,
    boundary: "Flip",
    marks: { turn: 4, ion: 3 },
  };
}

export const movementComparisonRows: readonly MovementComparisonRow[] = [
  ...SHIP_PROFILES.map(({ id }) => measure(defaultLoadout(id))),
  measure(AHK_LOADOUT),
  measureDrone(),
  {
    id: "derelict",
    name: "Intact Derelict",
    mass: "Missing mass",
    baseSpeed: "Passive drift",
    turn: "No stabilizers",
    initialAcceleration: "No engine",
    burnSpeeds: "No engine",
    boundary: "Warp",
    marks: { speed: 5 },
  },
];
