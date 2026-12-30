import {
  CORVETTE_MK1_HULL,
  FIGHTER_MK2_CHASSIS,
  FIGHTER_MK2_HULL,
} from "@void-drift/core";
import {
  ASSEMBLED_ION_DEFAULTS,
  ION_REFERENCE_MASS,
  PARTS,
  STABILIZER_ENERGY,
  STABILIZER_STRENGTH,
} from "@void-drift/mode-a";

/** Hull units from pivot: x forward, y distance outboard. Angles in degrees:
 * side thrust from forward toward the left-input lateral direction; stabilizer
 * thrust from aft toward that direction, as on Fighter Mk.2. */
export interface Pair {
  x: number;
  y: number;
  angle: number;
}

export interface PropulsionLayout {
  bareMass: number;
  inertiaPerMass: number;
  sidePairs: readonly Pair[];
  stabilizerPairs: readonly Pair[];
  /** Straight aft engines installed but idle on one input. */
  aftEngines: number;
}

const degrees = Math.PI / 180;
const ion = PARTS.ion;
const force =
  ASSEMBLED_ION_DEFAULTS.acceleration *
  ION_REFERENCE_MASS *
  (ion.ion?.strength ?? 1);

/** Rectangle and parallel-axis approximation used by the Fighter Mk.2. */
export function inertiaPerMass(
  length: number,
  width: number,
  bowToPivot: number,
): number {
  return (length ** 2 + width ** 2) / 12 + (bowToPivot - length / 2) ** 2;
}

/** Provisional mounts on the selected Option 2 hull, not a fitting decision. */
export const CORVETTE_DEFAULT: PropulsionLayout = {
  bareMass: 127,
  inertiaPerMass: CORVETTE_MK1_HULL.inertiaPerMass,
  sidePairs: [
    { x: -4.875, y: 11.7, angle: 42 },
    { x: -12.35, y: 10.075, angle: 26 },
  ],
  stabilizerPairs: [
    { x: 24.7, y: 3.25, angle: 73 },
    { x: 20.8, y: 4.55, angle: 73 },
    { x: 11.375, y: 6.175, angle: 73 },
  ],
  aftEngines: 0,
};

/** Drawing layers corresponding to CORVETTE_DEFAULT.sidePairs. */
export const CORVETTE_DEFAULT_ENGINE_LAYERS = [
  "Below hull",
  "Above hull",
] as const;

/** Actual Mk.2 mounts and two unlinked aft Light ions; no other equipment. */
export const FIGHTER_REFERENCE: PropulsionLayout = {
  bareMass: FIGHTER_MK2_CHASSIS.mass,
  inertiaPerMass: FIGHTER_MK2_HULL.inertiaPerMass,
  sidePairs: [
    {
      x: FIGHTER_MK2_CHASSIS.sideX,
      y: FIGHTER_MK2_CHASSIS.arm,
      angle: FIGHTER_MK2_CHASSIS.angle / degrees,
    },
  ],
  stabilizerPairs: FIGHTER_MK2_CHASSIS.stabilizers.pairs.map((pair) => ({
    x: pair.x,
    y: pair.y,
    angle: Math.atan2(pair.fy, -pair.fx) / degrees,
  })),
  aftEngines: 2,
};

export function fittedMass(layout: PropulsionLayout): number {
  return (
    layout.bareMass +
    (2 * layout.sidePairs.length + layout.aftEngines) * ion.mass
  );
}

export function inertia(layout: PropulsionLayout): number {
  return fittedMass(layout) * layout.inertiaPerMass;
}

/** Signed left-input moment arm, hull units per one active engine. */
export function sideLever(pair: Pair): number {
  return (
    pair.y * Math.cos(pair.angle * degrees) +
    pair.x * Math.sin(pair.angle * degrees)
  );
}

/** Signed group lever contribution before production's burn-side selection. */
export function stabilizerLever(pair: Pair): number {
  return (
    pair.x * Math.sin(pair.angle * degrees) -
    pair.y * Math.cos(pair.angle * degrees)
  );
}

/** Initial, fully powered response from rest. Forces are game mass·units/s²,
 * accelerations units/s², angular accelerations degrees/s², energy energy/s.
 * Left input is positive lateral and angular. No speed taper, cap, gravity,
 * life support, or subsequent braking is represented. Stabilizers always burn
 * at full duty on a held command; production selects their side by group lever. */
export function estimate(layout: PropulsionLayout, stabilizers = true) {
  const mass = fittedMass(layout);
  const moment = inertia(layout);
  const lever = layout.stabilizerPairs.reduce(
    (sum, pair) => sum + stabilizerLever(pair),
    0,
  );
  const side = Math.sign(lever);
  const active = stabilizers && layout.stabilizerPairs.length > 0;
  const mainForward = layout.sidePairs.reduce(
    (sum, p) => sum + Math.cos(p.angle * degrees),
    0,
  );
  const mainLateral = layout.sidePairs.reduce(
    (sum, p) => sum + Math.sin(p.angle * degrees),
    0,
  );
  const stabForward = active
    ? layout.stabilizerPairs.reduce(
        (sum, p) => sum - Math.cos(p.angle * degrees),
        0,
      ) * STABILIZER_STRENGTH
    : 0;
  const stabLateral = active
    ? layout.stabilizerPairs.reduce(
        (sum, p) => sum + Math.sin(p.angle * degrees),
        0,
      ) *
      STABILIZER_STRENGTH *
      side
    : 0;
  const forwardForce = force * (mainForward + stabForward);
  const lateralForce = force * (mainLateral + stabLateral);
  const mainTorque =
    force * layout.sidePairs.reduce((sum, pair) => sum + sideLever(pair), 0);
  const stabilizerTorque = active
    ? force * STABILIZER_STRENGTH * Math.abs(lever)
    : 0;
  return {
    mass,
    inertia: moment,
    sideLevers: layout.sidePairs.map(sideLever),
    stabilizerLevers: layout.stabilizerPairs.map(stabilizerLever),
    forwardForce,
    lateralForce,
    forwardAcceleration: forwardForce / mass,
    lateralAcceleration: lateralForce / mass,
    angularAccelerationWithoutStabilizers: mainTorque / moment / degrees,
    angularAcceleration: (mainTorque + stabilizerTorque) / moment / degrees,
    energyPerSecond:
      ion.draw *
      (layout.sidePairs.length +
        (active ? STABILIZER_ENERGY * layout.stabilizerPairs.length : 0)),
    straightAcceleration:
      (force * (2 * mainForward + layout.aftEngines)) / mass,
    straightEnergyPerSecond:
      ion.draw * (2 * layout.sidePairs.length + layout.aftEngines),
  };
}
