import { describe, expect, it } from "vitest";
import { encodeBuildLink, parseBuildLink } from "./build-link";
import {
  defaultLoadout,
  isScoredEligible,
  LoadoutSchema,
  PARTS,
  PaidIgnitionPartSchema,
  PLAYER_ROSTER,
  starterLoadout,
} from "./schemas/loadout";

describe("release player roster", () => {
  const roster = PLAYER_ROSTER;
  it("keeps broad loadouts but rejects retired player persistence and launch", () => {
    const old = defaultLoadout("fighter");
    const mk2 = defaultLoadout("fighter-mk2");
    expect(roster.ids.filter((id) => id.startsWith("fighter"))).toEqual([
      "fighter-mk2",
    ]);
    expect(roster.PlayerLoadoutSchema.safeParse(old).success).toBe(false);
    expect(roster.canLaunch(old, true)).toBe(false);
    expect(roster.canLaunch(mk2, false)).toBe(true);
    expect(roster.canLaunch({ ...mk2, side: "service-ion" }, false)).toBe(true);
    expect(
      roster.BuildStoreSchema.safeParse(roster.defaultBuildStore()).success,
    ).toBe(true);
    expect(
      roster.BuildStoreSchema.safeParse({
        ...roster.defaultBuildStore(),
        activeChassis: "fighter",
      }).success,
    ).toBe(false);
    expect(
      roster.BuildStoreSchema.safeParse({
        ...roster.defaultBuildStore(),
        fighter: old,
      }).success,
    ).toBe(false);
    expect(roster.defaultBuildStore().wasp).toEqual(starterLoadout("wasp"));
  });
  it("sanctions the family together for launch and ranked eligibility", () => {
    const base = defaultLoadout("fighter-mk2");
    const build = LoadoutSchema.parse({
      ...base,
      side: "service-ion",
      hull: base.hull.map((part, i) => (i === 0 ? "drone-launcher" : part)),
      aft: base.aft.map((part, i) => (i === 0 ? "fusion" : part)),
    });
    for (const id of ["drone-launcher", "fusion", "service-ion"] as const) {
      expect(roster.partClass(id)).toBe("scored");
    }
    expect(
      PaidIgnitionPartSchema.safeParse({
        ...PARTS.fusion,
        releaseClass: "scored",
      }).success,
    ).toBe(true);
    expect(roster.canLaunch(build, false)).toBe(true);
    expect(isScoredEligible(build)).toBe(true);
  });
  it("keeps the remaining preview ships and parts unsanctioned", () => {
    for (const id of ["fiddler", "corvette-mk1"] as const) {
      expect(roster.chassisClass(id)).toBe("preview");
      expect(roster.canLaunch(defaultLoadout(id), false)).toBe(false);
    }
    const base = defaultLoadout("fighter-mk2");
    for (const id of ["rail", "laser", "coil"] as const) {
      const build = LoadoutSchema.parse({
        ...base,
        hull: base.hull.map((part, i) => (i === 0 ? id : part)),
      });
      expect(roster.partClass(id)).toBe("preview");
      expect(roster.canLaunch(build, false)).toBe(false);
      expect(isScoredEligible(build, roster)).toBe(false);
    }
  });
  it("uses literal current IDs in links independent of Playground", () => {
    const query = encodeBuildLink(defaultLoadout("fighter-mk2"), false, roster);
    expect(query).toContain("ship=fighter-mk2");
    for (const on of [false, true]) {
      expect(parseBuildLink(query, on, roster).kind).toBe("valid");
      expect(
        parseBuildLink(query.replace("fighter-mk2", "fighter"), on, roster)
          .kind,
      ).toBe("malformed");
    }
    expect(() =>
      encodeBuildLink(defaultLoadout("fighter"), true, roster),
    ).toThrow();
    const replacement = encodeBuildLink(defaultLoadout("corvette-mk1"), true);
    const retired = replacement.replace("ship=corvette-mk1", "ship=corvette");
    for (const on of [false, true]) {
      expect(parseBuildLink(replacement, on).kind).toBe("valid");
      expect(parseBuildLink(retired, on).kind).toBe("malformed");
    }
    const retiredBuild = {
      ...defaultLoadout("corvette-mk1"),
      chassis: "corvette",
    };
    expect(LoadoutSchema.safeParse(retiredBuild).success).toBe(false);
    expect(roster.PlayerLoadoutSchema.safeParse(retiredBuild).success).toBe(
      false,
    );
    expect(roster.canLaunch(retiredBuild as never, true)).toBe(false);
  });
});
