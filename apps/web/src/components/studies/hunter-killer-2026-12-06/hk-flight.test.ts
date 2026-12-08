import { FIGHTER_MK1_DRAWING } from "@void-drift/core";
import {
  CHASSIS,
  defaultLoadout,
  FIGHTER,
  LoadoutSchema,
  PARTS,
} from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import { BURN_IDS, calculate } from "../../../lib/instrument";
import { type FlightGeometry, flyHunterKiller } from "./hk-flight";

// The study model must agree with the game where the game can fly the same
// thing: a Fighter with two side engines, its one stabilizer pair and nothing
// else fitted.
const xs = FIGHTER_MK1_DRAWING.hull.map((point) => point[0]);
const nose = Math.max(...xs);
const stern = Math.min(...xs);
const fighter: FlightGeometry = {
  side: {
    x: FIGHTER.sideX,
    y: FIGHTER.arm,
    angle: (FIGHTER.angle * 180) / Math.PI,
  },
  stabilizers: [{ x: 34, y: 2.5, angle: (Math.atan2(66, 20) * 180) / Math.PI }],
  otherMass: 0,
  inertiaPerMass:
    ((nose - stern) ** 2 + (2 * FIGHTER.width) ** 2) / 12 +
    ((nose + stern) / 2) ** 2,
};

describe("Hunter-Killer study flight model", () => {
  for (const engine of ["ion", "heavy-ion", "fusion"] as const)
    for (const burn of BURN_IDS)
      it(`matches the game for a Fighter on ${engine}, ${burn}`, () => {
        const loadout = LoadoutSchema.parse({
          ...defaultLoadout("fighter"),
          side: engine,
        });
        const game = calculate({ label: "Fighter", loadout }, burn);
        const { samples } = flyHunterKiller(
          {
            hullMass: CHASSIS.fighter.mass,
            ceiling:
              CHASSIS.fighter.baseSpeed + 2 * PARTS[engine].speedContribution,
            maxTurn: 180,
            engine,
            stabilizerPairs: 1,
          },
          burn,
          fighter,
        );
        expect(samples).toHaveLength(game.length);
        for (const [index, sample] of samples.entries()) {
          expect(sample.x).toBeCloseTo(game[index].x, 6);
          expect(sample.y).toBeCloseTo(game[index].y, 6);
          expect(sample.spin).toBeCloseTo(game[index].spin, 6);
        }
      });
});
