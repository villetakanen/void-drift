import {
  ARENA_RADIUS,
  CURRENT_ARENA_RADIUS,
  generateSolarSystem as generate,
} from "@void-drift/core";
import { createStar } from "./game-loop";
import { ATMOSPHERE_TUNING, GRAVITY_TUNING } from "./tuning";

export type { SolarSystem } from "@void-drift/core";
export {
  mercurialOrbit,
  mercurialRadius,
  orbitsConflict,
} from "@void-drift/core";

export function generateSolarSystem(input: unknown, seasonal = false) {
  return generate(
    input,
    {
      createStar: (x, y) => createStar("G", x, y),
      gravity: GRAVITY_TUNING,
      atmosphere: ATMOSPHERE_TUNING.habitable,
      arenaRadius: seasonal ? ARENA_RADIUS : CURRENT_ARENA_RADIUS,
    },
    seasonal,
  );
}
