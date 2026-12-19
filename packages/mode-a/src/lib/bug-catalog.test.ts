import { describe, expect, it } from "vitest";
import { applyBuildLink, encodeBuildLink, parseBuildLink } from "./build-link";
import { SHIP_IDENTITY } from "./config";
import {
  buildStats,
  createPlayerRoster,
  defaultBuildStore,
  defaultLoadout,
  fittedParts,
  LoadoutSchema,
  PLAYER_ROSTER,
  shipCommands,
  sideEngineCount,
} from "./schemas/loadout";

describe("Bug catalogue and fittings", () => {
  it("adds a preview Bug only to the current roster", () => {
    expect(PLAYER_ROSTER.ids.at(-1)).toBe("bug");
    expect(PLAYER_ROSTER.chassisClass("bug")).toBe("preview");
    expect(createPlayerRoster("shipped").isMember("bug")).toBe(false);
    expect(SHIP_IDENTITY.bug.longName).toBe("LHI Bug");
    const bug = defaultLoadout("bug");
    expect(bug).toMatchObject({ side: "ion", hull: [null], aft: [] });
    expect(defaultBuildStore().bug).toEqual(bug);
    expect(LoadoutSchema.safeParse({ ...bug, hull: ["ion"] }).success).toBe(
      false,
    );
    expect(LoadoutSchema.safeParse({ ...bug, side: null }).success).toBe(false);
    expect(LoadoutSchema.safeParse({ ...bug, hull: ["battery"] }).success).toBe(
      true,
    );
    expect(PLAYER_ROSTER.canLaunch(bug, false)).toBe(false);
    expect(PLAYER_ROSTER.canLaunch(bug, true)).toBe(true);
  });

  it("keeps shipped store defaults and validation scoped to its roster", () => {
    const shipped = createPlayerRoster("shipped");
    const defaults = shipped.defaultBuildStore();
    expect(defaults).not.toHaveProperty("bug");
    expect(defaults).toHaveProperty("fighter");
    expect(shipped.BuildStoreSchema.safeParse(defaults).success).toBe(true);
    expect(
      shipped.BuildStoreSchema.safeParse({
        ...defaults,
        bug: defaultLoadout("bug"),
      }).success,
    ).toBe(false);
    expect(
      shipped.BuildStoreSchema.safeParse({ ...defaults, activeChassis: "bug" })
        .success,
    ).toBe(false);
    expect(
      PLAYER_ROSTER.BuildStoreSchema.safeParse(
        PLAYER_ROSTER.defaultBuildStore(),
      ).success,
    ).toBe(true);
  });

  it("counts the physical engine and uses declared directional commands", () => {
    const bug = defaultLoadout("bug");
    expect(sideEngineCount(bug)).toBe(1);
    expect(fittedParts(bug)).toEqual(["ion"]);
    expect(shipCommands(bug)).toEqual({ engine: "both", turn: "exclusive" });
    expect(buildStats(bug).engineBreakdown).toEqual([
      { id: "ion", count: 1, contribution: 8 },
    ]);
    expect(sideEngineCount(defaultLoadout("wasp"))).toBe(1);
    expect(sideEngineCount(defaultLoadout("scout"))).toBe(2);
  });

  it("round-trips explicit empties and retains local options on import", () => {
    const bug = defaultLoadout("bug");
    expect(encodeBuildLink(bug, false)).toBe("v=1&ship=bug&parts=ion,-");
    const parsed = parseBuildLink(
      "?v=1&ship=bug&parts=plasma,battery&playground=on",
      false,
    );
    expect(parsed.kind).toBe("valid");
    if (parsed.kind !== "valid") throw new Error("expected valid link");
    expect(
      applyBuildLink(parsed.link, { ...bug, linkedEngines: true }),
    ).toMatchObject({
      side: "plasma",
      hull: ["battery"],
      linkedEngines: true,
    });
    expect(parseBuildLink("?v=1&ship=bug&parts=ion", false).kind).toBe(
      "malformed",
    );
  });
});
