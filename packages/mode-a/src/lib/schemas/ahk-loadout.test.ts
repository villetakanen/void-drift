import { describe, expect, it } from "vitest";
import {
  AHK_CHASSIS,
  AHK_LOADOUT,
  AhkLoadoutSchema,
  BuildStoreSchema,
  buildStats,
  CHASSIS,
  defaultBuildStore,
  defaultLoadout,
  FlightLoadoutSchema,
  fittedParts,
  flightChassis,
  LoadoutSchema,
} from "./loadout";

describe("A/H-K flight fitting", () => {
  it("validates only the fixed fitting and stays out of player storage", () => {
    expect(FlightLoadoutSchema.parse(AHK_LOADOUT)).toEqual(AHK_LOADOUT);
    expect(LoadoutSchema.safeParse(AHK_LOADOUT).success).toBe(false);
    expect(
      AhkLoadoutSchema.safeParse({ ...AHK_LOADOUT, side: "ion" }).success,
    ).toBe(false);
    expect(
      BuildStoreSchema.safeParse({ ...defaultBuildStore(), scout: AHK_LOADOUT })
        .success,
    ).toBe(false);
    expect(
      AhkLoadoutSchema.safeParse({
        ...AHK_LOADOUT,
        aft: ["drone-launcher", "ion-point-defence"],
      }).success,
    ).toBe(false);
    expect(
      AhkLoadoutSchema.safeParse({ ...AHK_LOADOUT, stabilizers: false })
        .success,
    ).toBe(false);
    expect(Object.isFrozen(AHK_LOADOUT)).toBe(true);
    expect(Object.isFrozen(AHK_LOADOUT.aft)).toBe(true);
    expect(Object.isFrozen(AHK_LOADOUT.hull)).toBe(true);
    expect("ahk-mk1" in CHASSIS).toBe(false);
  });

  it("assembles the specified performance and geometry", () => {
    expect(flightChassis(AHK_LOADOUT)).toBe(AHK_CHASSIS);
    expect(AHK_CHASSIS).toMatchObject({
      mass: 70,
      baseSpeed: 359,
      hull: 0,
      aft: 2,
      sideX: -9.425,
      arm: 7.15,
      angle: 35,
    });
    expect(fittedParts(AHK_LOADOUT)).toEqual([
      "heavy-ion",
      "heavy-ion",
      "ion-point-defence",
      "drone-launcher",
    ]);
    expect(buildStats(AHK_LOADOUT)).toMatchObject({
      mass: 137.5,
      poweredCruiseCeiling: 381,
      capacity: 200,
      coils: 0,
      lifeSupportDrain: 0.2,
      gravityGeneration: 1,
      maxTurn: 195,
      hullMultiplier: 0.8,
      endurance: 1000,
    });
  });

  it("retains player defaults", () => {
    const player = defaultLoadout("scout");
    expect(flightChassis(player)).toBe(CHASSIS.scout);
    expect(buildStats(player)).toMatchObject({
      capacity: 100,
      coils: 1,
      lifeSupportDrain: 0.8,
      gravityGeneration: 0,
      maxTurn: undefined,
      hullMultiplier: 1,
      endurance: 125,
    });
  });
});
