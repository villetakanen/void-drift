import { describe, expect, it } from "vitest";
import { applyBuildLink, encodeBuildLink, parseBuildLink } from "./build-link";
import {
  defaultLoadout,
  LoadoutSchema,
  PLAYER_ROSTER,
  starterLoadout,
} from "./schemas/loadout";

function valid(query: string, playgroundOn = false) {
  const result = parseBuildLink(query, playgroundOn);
  if (result.kind !== "valid") throw new Error(`Not valid: ${query}`);
  return result.link;
}

describe("build links", () => {
  it("round-trips every starter fitting", () => {
    for (const chassis of PLAYER_ROSTER.ids) {
      const build = starterLoadout(chassis);
      const query = encodeBuildLink(build, chassis === "fighter-mk2");
      expect(applyBuildLink(valid(query), build)).toEqual(build);
    }
  });
  it("keeps positions, drops incompatibles, and falls back on required engines", () => {
    const recipient = {
      ...defaultLoadout("wasp"),
      side: "plasma" as const,
      linkedEngines: true,
    };
    const result = applyBuildLink(
      valid("v=1&ship=wasp&parts=battery,plasma,battery"),
      recipient,
    );
    expect(result).toMatchObject({
      side: "ion",
      hull: [null, "battery"],
      stabilizers: true,
      linkedEngines: true,
    });
    expect(LoadoutSchema.safeParse(result).success).toBe(true);
    expect(
      applyBuildLink(valid("v=1&ship=scout&parts=ion,-,battery"), {
        ...defaultLoadout("scout"),
        stabilizers: false,
        linkedEngines: true,
      }),
    ).toMatchObject({
      hull: [null],
      aft: ["battery"],
      stabilizers: false,
      linkedEngines: true,
    });
  });
  it("handles Fiddler independent pairs in link order", () => {
    const link = valid(
      "v=1&ship=fiddler&parts=ion,-,light-ion-cannon,battery,-,gravity-coil,heavy-ion",
    );
    const build = applyBuildLink(link, defaultLoadout("fiddler"));
    expect(build).toMatchObject({
      side: "ion",
      hull: [null, "light-ion-cannon", "battery", null, "gravity-coil"],
      aft: ["heavy-ion", "heavy-ion"],
    });
    expect(encodeBuildLink(build, false)).toBe(
      "v=1&ship=fiddler&parts=ion,-,light-ion-cannon,battery,-,gravity-coil,heavy-ion",
    );
    expect(
      applyBuildLink(valid("v=1&ship=fiddler&parts=-,-,-,-,-,-,battery"), build)
        .aft,
    ).toEqual(["ion", "ion"]);
  });
  it("preserves recipient options when importing a Fighter Mk.2", () => {
    const link = valid(
      "v=1&ship=fighter-mk2&parts=ion,battery,-,-,-&playground=on",
    );
    expect(
      applyBuildLink(link, {
        ...defaultLoadout("fighter-mk2"),
        linkedEngines: true,
      }).linkedEngines,
    ).toBe(true);
  });
  it("shares rail as empty without editing local state and imports preview parts", () => {
    const build = { ...defaultLoadout("scout"), aft: ["rail" as const] };
    expect(encodeBuildLink(build, false)).toBe("v=1&ship=scout&parts=ion,-,-");
    expect(build.aft).toEqual(["rail"]);
    expect(
      applyBuildLink(valid(encodeBuildLink(build, false)), build).aft,
    ).toEqual([null]);
    expect(
      applyBuildLink(
        valid("v=1&ship=wasp&parts=fusion,-,-"),
        defaultLoadout("wasp"),
      ).side,
    ).toBe("fusion");
  });
  it("distinguishes no attempt from malformed links", () => {
    expect(parseBuildLink("?chassis=wasp&other=1", false)).toEqual({
      kind: "none",
    });
    for (const query of [
      "v=1",
      "v=2&ship=wasp&parts=ion,-,-",
      "v=1&v=1&ship=wasp&parts=ion,-,-",
      "v=1&ship=fighter&parts=ion,-,-,-,-",
      "v=1&ship=wasp&parts=ion,-,rail",
      "v=1&ship=wasp&parts=ion,-",
      "v=1&ship=wasp&parts=ion,-,-&playground=off",
      "v=1&ship=wasp&parts=ion,-,unknown&playground=on",
    ]) {
      expect(parseBuildLink(query, false)).toEqual({ kind: "malformed" });
    }
  });
});
