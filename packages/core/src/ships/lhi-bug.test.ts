import { describe, expect, it } from "vitest";
import { LHI_BUG_CHASSIS, LHI_BUG_DRAWING, LHI_BUG_MOUNTS } from "./lhi-bug";
import { PhysicalMountSchema, ShipCommandsSchema } from "./physical";
import { StabilizerGroupSchema } from "./stabilizers";
import { WASP, WASP_CHASSIS, WASP_DRAWING, WASP_MOUNTS } from "./wasp";

describe("LHI physical definitions", () => {
  it("validates mounts and commands for both ships", () => {
    for (const ship of [WASP_CHASSIS, LHI_BUG_CHASSIS]) {
      for (const mount of ship.mounts) PhysicalMountSchema.parse(mount);
      ShipCommandsSchema.parse(ship.commands);
      StabilizerGroupSchema.parse(ship.stabilizers);
    }
    expect(WASP_MOUNTS.map((m) => m.position)).toEqual([
      [1.5, -12],
      [1.5, 12],
      [-17.5, 0],
    ]);
    expect(WASP_DRAWING.facets).toEqual(WASP.facets);
    expect(WASP_MOUNTS.map((m) => m.layer)).toEqual([
      "beneath",
      "beneath",
      "above",
    ]);
    expect(LHI_BUG_MOUNTS.map((m) => m.position)).toEqual([
      [-2.75, 0],
      [-15.75, 0],
    ]);
    expect(LHI_BUG_CHASSIS.stabilizers.pairs.map((p) => p.x)).toEqual([
      15.75, -16.25,
    ]);
    expect(LHI_BUG_CHASSIS.stabilizers.inertiaPerMass).toBe(198.35);
    expect(LHI_BUG_CHASSIS.contactRadiusFlight).toBe(16);
    const bow = LHI_BUG_DRAWING.facets.find((f) =>
      f.points.some(([x, y]) => x === 22.25 && y === -3),
    );
    expect(bow?.color).toBe("#c8f4f0");
    expect(
      LHI_BUG_DRAWING.facets.filter((f) => f.color === "#000000"),
    ).toHaveLength(2);
    expect(
      LHI_BUG_DRAWING.facets.filter((f) => f.color === "#6193a9"),
    ).toHaveLength(2);
  });
});
