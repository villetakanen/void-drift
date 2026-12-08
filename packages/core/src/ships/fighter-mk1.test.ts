import { describe, expect, it } from "vitest";
import { FIGHTER_MK1_CHASSIS } from "./fighter-mk1";
import { FIGHTER_MK1_STABILIZERS } from "./stabilizers";

describe("Fighter Mk.1 chassis", () => {
  it("preserves its intrinsic geometry and handling in local units", () => {
    expect(FIGHTER_MK1_CHASSIS).toEqual({
      stabilizers: FIGHTER_MK1_STABILIZERS,
      mass: 95,
      baseSpeed: 330,
      sideX: -12,
      arm: 15,
      turnResponse: 2.5,
      angle: (26 * Math.PI) / 180,
      hullMounts: [
        [5, -11],
        [5, 11],
      ],
      aftMounts: [
        [-17, -5],
        [-17, 5],
      ],
      length: 48,
      width: 20,
      contactRadius: 48,
      slotLinkLines: { right: -40 },
    });
  });
});
