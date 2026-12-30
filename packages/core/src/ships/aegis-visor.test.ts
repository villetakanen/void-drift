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
      start: [0, -5.525],
      segments: [
        {
          kind: "cubic",
          control1: [-2.0207915, 2.894138],
          control2: [-1.949987, 5.142046],
          end: [-1.949987, 9.75],
        },
        { kind: "line", end: [1.949987, 1.3] },
        { kind: "line", end: [1.949987, -1.3] },
        {
          kind: "cubic",
          control1: [0, -4.601285],
          control2: [0.1567475, -6.843876],
          end: [-1.949987, -9.75],
        },
      ],
    });
    expect(AEGIS_VISOR_MK2_FOOTPRINT_INPUT).toHaveLength(66);
    expect(AEGIS_VISOR_MK2_FOOTPRINT_INPUT.at(-1)).toEqual([0, -5.525]);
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
      [0, -5.525],
      [-1.95, -1.625],
      [-1.95, 4.225],
      [0, 5.525],
      [1.95, 4.225],
      [1.95, -1.625],
    ]);
    expect(FIGHTER_MK1_DRAWING.cockpit).toEqual([
      [16.9, 0],
      [13, -1.95],
      [7.15, -1.95],
      [5.85, 0],
      [7.15, 1.95],
      [13, 1.95],
    ]);
    expect(FIGHTER_MK1_DRAWING.hull).toEqual([
      [31.2, 0],
      [-11.7, -13],
      [-16.25, -11.05],
      [-12.35, 0],
      [-16.25, 11.05],
      [-11.7, 13],
    ]);
  });
});
