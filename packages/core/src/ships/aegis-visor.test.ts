import {
  AEGIS_VISOR_OUTLINE,
  AEGIS_VISOR_SVG,
} from "@void-drift/core/ships/aegis-visor";
import { describe, expect, it } from "vitest";
import { FIGHTER_MK1_DRAWING } from "./fighter-mk1";

describe("Advance visor Mk.1", () => {
  it("places the standalone bow-up outline on the Fighter without changing its hull", () => {
    expect(AEGIS_VISOR_SVG).toContain("<title>Advance visor Mk.1</title>");
    expect(AEGIS_VISOR_OUTLINE).toEqual([
      [0, -8.5],
      [-3, -2.5],
      [-3, 6.5],
      [0, 8.5],
      [3, 6.5],
      [3, -2.5],
    ]);
    expect(FIGHTER_MK1_DRAWING.cockpit).toEqual([
      [26, 0],
      [20, -3],
      [11, -3],
      [9, 0],
      [11, 3],
      [20, 3],
    ]);
    expect(FIGHTER_MK1_DRAWING.hull).toEqual([
      [48, 0],
      [-18, -20],
      [-25, -17],
      [-19, 0],
      [-25, 17],
      [-18, 20],
    ]);
  });
});
