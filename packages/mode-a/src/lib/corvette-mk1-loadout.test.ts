import { describe, expect, it } from "vitest";
import { SHIP_IDENTITY } from "./config";
import {
  buildStats,
  CHASSIS,
  createPlayerRoster,
  defaultLoadout,
  fittedParts,
  LoadoutSchema,
  PARTS,
  PLAYER_ROSTER,
  sideEngineCount,
  starterLoadout,
} from "./schemas/loadout";

describe("Corvette Mk.1 fittings", () => {
  const base = defaultLoadout("corvette-mk1");
  it("requires at least one explicitly defined side pair", () => {
    for (const [side, side2] of [
      ["ion", null],
      [null, "ion"],
      ["ion", "ion"],
    ] as const) {
      expect(LoadoutSchema.safeParse({ ...base, side, side2 }).success).toBe(
        true,
      );
    }
    expect(
      LoadoutSchema.safeParse({
        ...base,
        side: null,
        side2: null,
        aft: ["ion", "ion"],
      }).success,
    ).toBe(false);
    expect(LoadoutSchema.safeParse({ ...base, side2: undefined }).success).toBe(
      false,
    );
    const fighter = defaultLoadout("fighter-mk2");
    expect(LoadoutSchema.safeParse({ ...fighter, side: null }).success).toBe(
      false,
    );
    expect(LoadoutSchema.safeParse({ ...fighter, side2: null }).success).toBe(
      false,
    );
  });
  it("starts with four light ions and no equipment", () => {
    expect(starterLoadout("corvette-mk1")).toEqual(base);
    expect(base.hull).toEqual([null, null, null, null]);
    expect(base.aft).toEqual([null, null]);
    expect(fittedParts(base)).toEqual(["ion", "ion", "ion", "ion"]);
    expect(base.stabilizers).toBe(true);
    expect(base.linkedEngines).toBe(false);
  });
  it("replaces the historical corvette in the candidate roster only", () => {
    expect(PLAYER_ROSTER.ids).toContain("corvette-mk1");
    expect(PLAYER_ROSTER.ids).not.toContain("corvette");
    expect(PLAYER_ROSTER.chassisClass("corvette-mk1")).toBe("preview");
    expect(createPlayerRoster("shipped").ids).toContain("corvette");
    expect(CHASSIS.corvette).toBeDefined();
    expect(SHIP_IDENTITY.corvette).toBeDefined();
  });
  it("sums each fitted pair's thrust and torque", () => {
    for (const [side, side2] of [
      ["ion", "ion"],
      ["ion", null],
      [null, "ion"],
    ] as const) {
      const build = LoadoutSchema.parse({ ...base, side, side2 });
      const stats = buildStats(build);
      const a = (42 * Math.PI) / 180,
        b = (26 * Math.PI) / 180;
      expect(sideEngineCount(build)).toBe(
        (Number(!!side) + Number(!!side2)) * 2,
      );
      expect(stats.acceleration).toBeCloseTo(
        (2 *
          PARTS.ion.thrust *
          (Number(!!side) * Math.cos(a) + Number(!!side2) * Math.cos(b))) /
          stats.mass,
      );
      expect(stats.turnRate).toBeCloseTo(
        (PARTS.ion.thrust *
          (Number(!!side) * (11.7 * Math.cos(a) - 4.875 * Math.sin(a)) +
            Number(!!side2) * (10.075 * Math.cos(b) - 12.35 * Math.sin(b)))) /
          (stats.mass * CHASSIS["corvette-mk1"].stabilizers.inertiaPerMass),
      );
    }
  });
  it("applies the fighter playground drain only when enabled", () => {
    const fighter = defaultLoadout("fighter-mk2");
    const off = buildStats(fighter),
      on = buildStats(fighter, PARTS, true);
    expect(off.lifeSupportDrain).toBe(0.8);
    expect(on.lifeSupportDrain).toBe(0.72);
    expect(on.drain).toBeCloseTo(on.engineDraw + 0.72);
    expect(on.endurance).toBeCloseTo(on.capacity / 0.72);
    expect(on.fullEndurance).toBeCloseTo(on.capacity / on.drain);
  });
});
