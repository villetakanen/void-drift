import { describe, expect, it } from "vitest";
import { encodeBuildLink, parseBuildLink } from "./build-link";
import {
  createPlayerRoster,
  defaultLoadout,
  starterLoadout,
} from "./schemas/loadout";

describe("release player roster", () => {
  const roster = createPlayerRoster("mk2");
  it("keeps broad loadouts but rejects retired player persistence and launch", () => {
    const old = defaultLoadout("fighter");
    const mk2 = defaultLoadout("fighter-mk2");
    expect(roster.ids.filter((id) => id.startsWith("fighter"))).toEqual([
      "fighter-mk2",
    ]);
    expect(roster.PlayerLoadoutSchema.safeParse(old).success).toBe(false);
    expect(roster.canLaunch(old, true)).toBe(false);
    expect(roster.canLaunch(mk2, false)).toBe(true);
    expect(roster.canLaunch({ ...mk2, side: "service-ion" }, false)).toBe(
      false,
    );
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
  });
});
