import {
  FIGHTER_MK2_CHASSIS,
  FIGHTER_MK2_DRAWING,
  FIGHTER_MK2_HULL,
} from "@void-drift/core";
import { expect, it, vi } from "vitest";
import {
  BUILD_FLIGHT_SCALE,
  buildCollisionRadius,
  buildMounts,
  drawBuild,
} from "./build-renderer";
import { drawCockpitMaterial } from "./cockpit-material";
import { defaultLoadout } from "./schemas/loadout";
import { stabilizerGroup } from "./stabilizers";

it("registers every Fighter mount and uses the Mk.2 contact radius", () => {
  const build = defaultLoadout("fighter-mk2");
  const mounts = buildMounts(build);
  expect(
    mounts
      .filter((m) => m.group === "hull")
      .map(({ x, y, underHull }) => [x, y, underHull]),
  ).toEqual(FIGHTER_MK2_CHASSIS.hullMounts.map(([x, y]) => [x, y, true]));
  expect(
    mounts.filter((m) => m.group === "aft").map(({ x, y }) => [x, y]),
  ).toEqual(FIGHTER_MK2_CHASSIS.aftMounts);
  expect(mounts[0].x).toBe(FIGHTER_MK2_CHASSIS.sideX);
  expect(buildCollisionRadius(build)).toBe(
    FIGHTER_MK2_CHASSIS.contactRadius * BUILD_FLIGHT_SCALE,
  );
  expect(stabilizerGroup(build.chassis).pairs).toHaveLength(2);
});

it("places the unscaled visor at the transformed CAD cockpit centre", () => {
  const translate = vi.fn();
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get(_target, key) {
      if (key === "translate") return translate;
      if (key === "createLinearGradient") return () => ({ addColorStop() {} });
      if (key === "globalAlpha") return 1;
      return () => {};
    },
    set() {
      return true;
    },
  });
  drawCockpitMaterial(ctx, "fighter-mk2");
  expect(translate).toHaveBeenCalledWith(
    48 + FIGHTER_MK2_HULL.mountOffsetX - 24.3125 * (40 / 41.625),
    0,
  );
});

it("paints Mk.2 markings on the hull above under-hull fittings, with both slit pairs", () => {
  const events: string[] = [];
  const paintedMarkings: string[] = [];
  let fillStyle = "";
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get(_target, key) {
      if (key === "fill")
        return (path?: Path2D) => {
          events.push(path ? "marking" : "fill");
          if (path) paintedMarkings.push(fillStyle);
        };
      return () => {};
    },
    set(_target, key, value) {
      if (key === "fillStyle") fillStyle = value;
      return true;
    },
  });
  const build = {
    ...defaultLoadout("fighter-mk2"),
    hull: ["battery", null],
  } as ReturnType<typeof defaultLoadout>;
  const painter = vi.fn(() => {
    events.push("fitting");
    return true;
  });
  const mounts = buildMounts(build).map((mount) =>
    mount.group === "hull" ? mount : { ...mount, part: null },
  );
  vi.stubGlobal("Path2D", class {});
  try {
    drawBuild(
      ctx,
      build,
      0,
      0,
      0,
      1,
      "",
      undefined,
      mounts,
      undefined,
      false,
      painter,
    );
  } finally {
    vi.unstubAllGlobals();
  }
  expect(events.indexOf("fitting")).toBeLessThan(events.indexOf("fill"));
  expect(events.indexOf("marking")).toBeGreaterThan(events.indexOf("fill"));
  expect(paintedMarkings).toEqual([
    "oklch(88% 0.074 55)",
    "oklch(53% 0.028 250)",
  ]);
  expect(events.filter((event) => event === "fill")).toHaveLength(
    FIGHTER_MK2_DRAWING.facets.length + 4,
  );
});
