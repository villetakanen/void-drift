import { describe, expect, it } from "vitest";
import { FIGHTER_MK1_CHASSIS } from "./fighter-mk1";
import { FIGHTER_MK1_STABILIZERS } from "./stabilizers";

describe("Fighter Mk.1 chassis", () => {
  it("preserves its intrinsic geometry and handling in local units", () => {
    expect(FIGHTER_MK1_CHASSIS).toEqual({
      stabilizers: FIGHTER_MK1_STABILIZERS,
      mass: 95,
      baseSpeed: 330,
      sideX: -7.8,
      arm: 9.75,
      turnResponse: 2.5,
      angle: (26 * Math.PI) / 180,
      hullMounts: [
        [3.25, -7.15],
        [3.25, 7.15],
      ],
      aftMounts: [
        [-11.05, -3.25],
        [-11.05, 3.25],
      ],
      length: 31.2,
      width: 13,
      contactRadius: 31.2,
      slotLinkLines: { right: -26 },
    });
  });
});
