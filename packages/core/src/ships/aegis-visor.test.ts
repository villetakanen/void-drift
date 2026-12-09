import {
  AEGIS_VISOR_MK2_FOOTPRINT_INPUT,
  AEGIS_VISOR_MK2_OUTLINE,
  AEGIS_VISOR_MK2_SVG,
  AEGIS_VISOR_OUTLINE,
  AEGIS_VISOR_SVG,
} from "@void-drift/core/ships/aegis-visor";
import { describe, expect, it } from "vitest";
import { FIGHTER_MK1_DRAWING } from "./fighter-mk1";

describe("Advance visor Mk.2", () => {
  it("exposes the authored relative cubic controls and sampled bow-up outline", () => {
    expect(AEGIS_VISOR_MK2_SVG).toContain("<title>Aegis/Advance Mk.2</title>");
    expect(AEGIS_VISOR_MK2_OUTLINE).toEqual({
      start: [0, -8.5],
      segments: [
        {
          kind: "cubic",
          control1: [-3.10891, 4.45252],
          control2: [-2.99998, 7.91084],
          end: [-2.99998, 15],
        },
        { kind: "line", end: [2.99998, 2] },
        { kind: "line", end: [2.99998, -2] },
        {
          kind: "cubic",
          control1: [0, -7.0789],
          control2: [0.24115, -10.52904],
          end: [-2.99998, -15],
        },
      ],
    });
    expect(AEGIS_VISOR_MK2_FOOTPRINT_INPUT).toHaveLength(66);
    expect(AEGIS_VISOR_MK2_FOOTPRINT_INPUT.at(-1)).toEqual([0, -8.5]);
    expect(
      AEGIS_VISOR_MK2_SVG.match(/id="cockpit-aegis-advance-mk2-outline"/g),
    ).toHaveLength(1);
    expect(
      AEGIS_VISOR_MK2_SVG.match(/href="#cockpit-aegis-advance-mk2-outline"/g),
    ).toHaveLength(3);
  });
});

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
