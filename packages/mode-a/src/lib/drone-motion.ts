import type { GameObject } from "@void-drift/core";
import { advanceAngularMotion, angularBurn } from "./angular-motion";
import { engineImpulse } from "./build-flight";
import { DRONE_BODY } from "./schemas/drone-body";
import { STABILIZER_STRENGTH } from "./schemas/ion";
import { PARTS } from "./schemas/loadout";

const body = DRONE_BODY;
const turnAcceleration =
  (PARTS.ion.thrust *
    STABILIZER_STRENGTH *
    body.stabilizer.standardShare *
    body.stabilizer.lever) /
  body.inertia;

/** Command -1, 0 (brake), or 1. Angles and spin are in radians. */
export function advanceDroneAngle(
  angle: number,
  spin: number,
  command: -1 | 0 | 1,
  dt: number,
) {
  const burn = angularBurn(command, spin, turnAcceleration, dt);
  return advanceAngularMotion(
    angle,
    spin,
    burn.direction * burn.duty * turnAcceleration * dt,
    (body.maxTurn * Math.PI) / 180,
    dt,
    !command && !!burn.duty,
  );
}

/** Apply centred engine thrust after angular advancement; returns delivered fraction. */
export function applyDroneForwardImpulse(drone: GameObject, dt: number) {
  const delivered = engineImpulse(
    drone,
    drone.rotation,
    body.engine.thrust / body.mass,
    body.baseSpeed + body.engine.speedContribution,
    dt,
  );
  // Round-off at the ceiling must not light the drive or arm the fuse.
  return delivered < 1e-10 ? 0 : delivered;
}
