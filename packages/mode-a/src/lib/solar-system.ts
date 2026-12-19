import {
  ARENA_RADIUS,
  CURRENT_ARENA_RADIUS,
  generateSolarSystem as generate,
  generateSolarSystemSpecimens as generateSpecimens,
} from "@void-drift/core";
import { createStar } from "./game-loop";
import { ATMOSPHERE_TUNING, GRAVITY_TUNING } from "./tuning";

export type { SolarSystem } from "@void-drift/core";
export {
  mercurialOrbit,
  mercurialRadius,
  orbitsConflict,
} from "@void-drift/core";

function solarSystemConfig(seasonal: boolean) {
  return {
    createStar: (x: number, y: number) => createStar("G", x, y),
    gravity: GRAVITY_TUNING,
    atmosphere: ATMOSPHERE_TUNING.habitable,
    arenaRadius: seasonal ? ARENA_RADIUS : CURRENT_ARENA_RADIUS,
  };
}

export function generateSolarSystem(input: unknown, seasonal = false) {
  return generate(input, solarSystemConfig(seasonal), seasonal);
}

/** Complete current-rules family roster for isolated inspection. */
export function generateSolarSystemSpecimens(input: unknown) {
  return generateSpecimens(input, solarSystemConfig(false));
}
