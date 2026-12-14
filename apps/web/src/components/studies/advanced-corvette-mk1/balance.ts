import { Vec2 } from "@void-drift/core";
import {
  ASSEMBLED_ION_DEFAULTS,
  engineImpulse,
  ION_REFERENCE_MASS,
  PARTS,
  STEP,
  SUBSTEP_COUNT,
  SUBSTEP_DT,
} from "@void-drift/mode-a";
import { movementBurnTimes } from "../../../lib/movement-comparison";
import { CORVETTE_DEFAULT } from "./propulsion";

export const CORVETTE_BASE_SPEED = 312;

/** Synthetic single centered Light ion, matching the movement comparison's substeps. */
export function corvetteIonReference() {
  const ship = {
    pos: new Vec2(0, 0),
    vel: new Vec2(0, 0),
    acc: new Vec2(0, 0),
    rotation: 0,
    radius: 1,
  };
  const acceleration =
    (ASSEMBLED_ION_DEFAULTS.acceleration *
      ION_REFERENCE_MASS *
      (PARTS.ion.ion?.strength ?? 0)) /
    (CORVETTE_DEFAULT.bareMass + PARTS.ion.mass);
  const ceiling = CORVETTE_BASE_SPEED + PARTS.ion.speedContribution;
  const burnSpeeds: number[] = [];
  let initialAcceleration = 0;
  for (
    let tick = 1;
    tick <= Math.round(movementBurnTimes[movementBurnTimes.length - 1] / STEP);
    tick++
  ) {
    for (let substep = 0; substep < SUBSTEP_COUNT; substep++) {
      engineImpulse(ship, 0, acceleration, ceiling, SUBSTEP_DT);
      if (tick === 1 && substep === 0)
        initialAcceleration = ship.vel.mag() / SUBSTEP_DT;
    }
    if (movementBurnTimes.some((time) => Math.round(time / STEP) === tick))
      burnSpeeds.push(ship.vel.mag());
  }
  return { initialAcceleration, burnSpeeds };
}
