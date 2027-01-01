import { describe, expect, it } from "vitest";
import { applyBuildLink, encodeBuildLink, parseBuildLink } from "./build-link";
import { SHIP_IDENTITY } from "./config";
import {
  buildStats,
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
