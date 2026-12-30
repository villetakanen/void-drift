import { CORVETTE_MK1_CHASSIS, CORVETTE_MK1_DRAWING } from "@void-drift/core";
import { expect, it, vi } from "vitest";
import { applyBuildLink, encodeBuildLink, parseBuildLink } from "./build-link";
import { buildMounts, buildSlotLinks, drawBuild } from "./build-renderer";
import { defaultLoadout } from "./schemas/loadout";

it("maps all physical mounts and both crossbars", () => {
  const build = {
    ...defaultLoadout("corvette-mk1"),
    side: null,
    side2: "heavy-ion" as const,
  };
  const mounts = buildMounts(build);
  expect(mounts).toHaveLength(10);
  for (const [i, physical] of CORVETTE_MK1_CHASSIS.mounts.entries()) {
    expect(mounts[i]).toMatchObject({
      key: physical.id,
      x: physical.position[0],
      y: physical.position[1],
      angle: physical.angle,
      underHull: physical.layer === "beneath",
      required: false,
    });
  }
  expect(mounts.map((m) => m.part)).toEqual([
    null,
    null,
    "heavy-ion",
    "heavy-ion",
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  expect(mounts.map((m) => [m.group, m.index, m.type])).toEqual([
    ["side", 0, "engine"],
    ["side", 0, "engine"],
    ["side", 1, "engine"],
    ["side", 1, "engine"],
    ...[0, 1, 2, 3].map((i) => ["hull", i, "equipment"]),
    ...[0, 1].map((i) => ["aft", i, "universal"]),
  ]);
  const links = buildSlotLinks("corvette-mk1", mounts);
  expect(
    links.map((l) => [l.primary.key, l.secondary.key, l.points[1][0]]),
  ).toEqual([
    ["side-1-port", "side-1-starboard", -10.075],
    ["side-2-port", "side-2-starboard", -17.55],
  ]);
});

it("draws facets, markings and cockpit", () => {
  vi.stubGlobal("Path2D", class {});
  const fill = vi.fn();
  const translate = vi.fn();
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get(_target, key) {
      if (key === "fill") return fill;
      if (key === "translate") return translate;
      if (key === "createLinearGradient") return () => ({ addColorStop() {} });
      if (key === "globalAlpha") return 1;
      return () => {};
    },
    set() {
      return true;
    },
  });
  try {
    drawBuild(ctx, defaultLoadout("corvette-mk1"), 0, 0, 0);
    expect(fill.mock.calls.length).toBeGreaterThanOrEqual(
      CORVETTE_MK1_DRAWING.facets.length + CORVETTE_MK1_DRAWING.markings.length,
    );
    expect(translate).toHaveBeenCalledWith(
      CORVETTE_MK1_DRAWING.cockpit.x,
      CORVETTE_MK1_DRAWING.cockpit.y,
    );
  } finally {
    vi.unstubAllGlobals();
  }
});

it("round trips eight entries, applies pair fallback, and rejects retired links", () => {
  const recipient = defaultLoadout("corvette-mk1");
  const query =
    "v=1&ship=corvette-mk1&parts=-,heavy-ion,light-ion-cannon,-,-,ion-point-defence,drone-launcher,heavy-well";
  const parsed = parseBuildLink(query, false);
  expect(parsed.kind).toBe("valid");
  if (parsed.kind !== "valid") throw new Error("invalid link");
  const build = applyBuildLink(parsed.link, recipient);
  expect(build).toMatchObject({ side: null, side2: "heavy-ion" });
  expect(encodeBuildLink(build, false)).toBe(query);
  const fallback = parseBuildLink(
    "v=1&ship=corvette-mk1&parts=battery,-,-,-,-,-,heavy-ion,-",
    false,
  );
  if (fallback.kind !== "valid") throw new Error("invalid link");
  expect(encodeBuildLink(applyBuildLink(fallback.link, recipient), false)).toBe(
    "v=1&ship=corvette-mk1&parts=ion,-,-,-,-,-,heavy-ion,-",
  );
  expect(
    parseBuildLink(
      "v=1&ship=corvette&parts=ion,-,-,-,-,-,heavy-ion,-&playground=on",
      false,
    ),
  ).toEqual({ kind: "malformed" });
  expect(parseBuildLink(`${query},-,-`, false)).toEqual({ kind: "malformed" });
});
