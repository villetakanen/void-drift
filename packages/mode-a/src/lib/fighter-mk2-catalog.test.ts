import { FIGHTER_MK2_CHASSIS } from "@void-drift/core";
import { expect, it } from "vitest";
import { SHIP_IDENTITY, SHIP_PROFILE_BY_ID, SHIP_PROFILES } from "./config";
import {
  BuildStoreSchema,
  CHASSIS,
  defaultBuilds,
  defaultLoadout,
  isScoredEligible,
  LoadoutSchema,
  starterLoadout,
} from "./schemas/loadout";
import {
  ShipIdentitiesSchema,
  ShipProfilesSchema,
} from "./schemas/ship-profile";

it("registers the Mk.2 identity, profile and Core physical chassis", () => {
  expect(ShipIdentitiesSchema.parse(SHIP_IDENTITY)["fighter-mk2"]).toEqual({
    shortName: "Fighter",
    longName: "Advance X-F Interceptor Mk.2",
    trait: "The Angry Triangle, sharpened.",
  });
  expect(ShipProfilesSchema.parse(SHIP_PROFILES)).toContainEqual(
    SHIP_PROFILE_BY_ID["fighter-mk2"],
  );
  expect(CHASSIS["fighter-mk2"]).toMatchObject({
    ...FIGHTER_MK2_CHASSIS,
    angle: (FIGHTER_MK2_CHASSIS.angle * 180) / Math.PI,
    releaseClass: "preview",
    hull: 2,
    aft: 2,
  });
});

it("shares Fighter fitting validation but uses the Mk.2 for ranked play", () => {
  const fighter = starterLoadout("fighter");
  const mk2 = starterLoadout("fighter-mk2");
  expect(mk2).toEqual({ ...fighter, chassis: "fighter-mk2" });
  expect(defaultLoadout("fighter-mk2")).toEqual({
    ...defaultLoadout("fighter"),
    chassis: "fighter-mk2",
  });
  expect(LoadoutSchema.safeParse({ ...mk2, side: null }).success).toBe(false);
  expect(LoadoutSchema.safeParse({ ...mk2, hull: ["ion", null] }).success).toBe(
    false,
  );
  expect(isScoredEligible(fighter)).toBe(false);
  expect(isScoredEligible(mk2)).toBe(true);
});

it("defaults a missing Mk.2 build without replacing saved builds and checks its key", () => {
  const { "fighter-mk2": _, ...old } = defaultBuilds();
  old.fighter.side = "plasma";
  const restored = BuildStoreSchema.parse({ ...old, activeChassis: "fighter" });
  expect(restored.fighter).toEqual(old.fighter);
  expect(restored["fighter-mk2"]).toEqual(defaultLoadout("fighter-mk2"));
  expect(restored.activeChassis).toBe("fighter");
  expect(
    BuildStoreSchema.safeParse({ ...restored, "fighter-mk2": old.fighter })
      .success,
  ).toBe(false);
  expect(
    BuildStoreSchema.parse({ ...restored, activeChassis: "fighter-mk2" })
      .activeChassis,
  ).toBe("fighter-mk2");
});
