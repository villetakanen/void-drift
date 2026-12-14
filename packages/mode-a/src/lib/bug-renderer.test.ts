import {
  LHI_BUG_CHASSIS,
  LHI_BUG_DRAWING,
  WASP_CHASSIS,
} from "@void-drift/core";
import { describe, expect, it } from "vitest";
import {
  BUILD_FLIGHT_SCALE,
  buildCollisionRadius,
  buildMounts,
  buildNozzlePose,
  drawBuild,
} from "./build-renderer";
import { defaultLoadout } from "./schemas/loadout";
import {
  lhiStabilizers,
  stabilizerGroup,
  stabilizerGroupLever,
  stabilizerMount,
} from "./stabilizers";

describe("LHI physical rendering", () => {
  it.each(["bug", "wasp"] as const)(
    "maps %s physical mounts to fitting slots",
    (id) => {
      const build = defaultLoadout(id);
      build.hull[0] = "light-ion-cannon";
      const physical =
        id === "bug" ? LHI_BUG_CHASSIS.mounts : WASP_CHASSIS.mounts;
      const mounts = buildMounts(build);
      expect(mounts.map((m) => [m.x, m.y, m.angle, m.underHull])).toEqual(
        physical.map((m) => [
          m.position[0],
          m.position[1],
          m.angle,
          m.layer === "beneath",
        ]),
      );
      expect(mounts[0].part).toBe("light-ion-cannon");
      const engine = mounts.find((m) => m.type === "engine");
      if (!engine) throw new Error("expected engine mount");
      expect(engine.part).toBe(build.side);
      expect(buildNozzlePose(build, engine).y).toBe(0);
    },
  );

  it("keeps mount labels and Bug stabilizer pivot", () => {
    expect(buildMounts(defaultLoadout("wasp")).map((m) => m.label)).toEqual([
      "Left wing · Equipment",
      "Right wing · Equipment",
      "Rear center · Engine",
    ]);
    expect(buildMounts(defaultLoadout("bug"))[0].label).toBe(
      "Middle · Equipment",
    );
    expect(lhiStabilizers("bug")?.front.x).toBe(15.75);
    expect(stabilizerMount("bug").lever).toBe(
      stabilizerGroupLever(stabilizerGroup("bug")),
    );
  });

  it("paints both Wasp wing fittings beneath the hull", () => {
    const build = defaultLoadout("wasp");
    build.hull[0] = "battery";
    build.hull[1] = "battery";
    const events: string[] = [];
    const ctx = new Proxy({} as CanvasRenderingContext2D, {
      get(_target, key) {
        if (key === "fill") return () => events.push("hull");
        return () => {};
      },
      set() {
        return true;
      },
    });
    drawBuild(
      ctx,
      build,
      0,
      0,
      0,
      1,
      "",
      undefined,
      undefined,
      undefined,
      false,
      (_ctx, mount) => {
        if (mount.group === "hull") events.push(mount.key);
        return true;
      },
    );
    expect(events.indexOf("hull-0")).toBeLessThan(events.indexOf("hull"));
    expect(events.indexOf("hull-1")).toBeLessThan(events.indexOf("hull"));
  });

  it("paints the middle fitting beneath the hull and applies glass", () => {
    const build = defaultLoadout("bug");
    build.hull[0] = "battery";
    const events: string[] = [];
    const gradient = { addColorStop() {} };
    const ctx = new Proxy({} as CanvasRenderingContext2D, {
      get(_target, key) {
        if (key === "createLinearGradient")
          return () => {
            events.push("glass");
            return gradient;
          };
        if (key === "fill") return () => events.push("hull");
        return () => {};
      },
      set() {
        return true;
      },
    });
    drawBuild(
      ctx,
      build,
      0,
      0,
      0,
      1,
      "",
      undefined,
      undefined,
      undefined,
      true,
      (_ctx, mount) => {
        if (mount.group === "hull") events.push("fitting");
        return true;
      },
    );
    expect(events.indexOf("fitting")).toBeLessThan(events.indexOf("hull"));
    expect(events.indexOf("glass")).toBeGreaterThan(events.indexOf("hull"));
    expect(LHI_BUG_DRAWING.facets.length).toBeGreaterThan(0);
  });

  it("keeps the Bug's flight-unit base radius and includes extended fittings", () => {
    const build = defaultLoadout("bug");
    expect(buildCollisionRadius(build)).toBeGreaterThanOrEqual(16);
    build.hull[0] = "drone-launcher";
    expect(buildCollisionRadius(build)).toBeGreaterThanOrEqual(16);
    expect(LHI_BUG_CHASSIS.contactRadiusFlight).toBe(16);
    expect(16 * BUILD_FLIGHT_SCALE).toBeLessThan(16);
  });
});
