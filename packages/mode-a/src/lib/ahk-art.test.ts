import { Vec2 } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { AHK_FACETS } from "./ahk-art";
import {
  BUILD_FLIGHT_SCALE,
  buildCollisionRadius,
  buildMounts,
  buildNozzlePose,
  buildPlumeEmitters,
  weaponPose,
} from "./build-renderer";
import { AHK_LOADOUT } from "./schemas/loadout";
import { AHK_STABILIZERS, lhiStabilizers } from "./stabilizers";

describe("A/H-K art and mounts", () => {
  it("keeps the fixed fitting and both stabilizer pairs at their selected poses", () => {
    const mounts = buildMounts(AHK_LOADOUT);
    expect(
      mounts.map(({ x, y, part, underHull }) => [x, y, part, underHull]),
    ).toEqual([
      [-14.5, -11, "heavy-ion", true],
      [-14.5, 11, "heavy-ion", true],
      [-12.5, -6.5, "ion-point-defence", false],
      [-12.5, 6.5, "drone-launcher", false],
    ]);
    expect(mounts[0].angle).toBeCloseTo((35 * Math.PI) / 180);
    expect(mounts[1].angle).toBeCloseTo((-35 * Math.PI) / 180);
    const emitters = buildPlumeEmitters(AHK_LOADOUT);
    expect(emitters).toHaveLength(6);
    expect(emitters[0]).toMatchObject(buildNozzlePose(AHK_LOADOUT, mounts[0]));
    for (const [index, pair] of [
      AHK_STABILIZERS.front,
      AHK_STABILIZERS.rear,
    ].entries()) {
      for (const [j, side] of [-1, 1].entries()) {
        const emitter = emitters[2 + 2 * index + j];
        expect(emitter.x).toBeCloseTo((pair.x - pair.fx) * BUILD_FLIGHT_SCALE);
        expect(emitter.y).toBeCloseTo(
          side * (pair.y + pair.fy) * BUILD_FLIGHT_SCALE,
        );
        expect(emitter.angle).toBeCloseTo(Math.atan2(-side * pair.fy, pair.fx));
      }
    }
    expect(lhiStabilizers(AHK_LOADOUT.chassis)).toBeNull();
  });

  it("uses hull and fitting geometry for collision and weapon poses", () => {
    const radius = buildCollisionRadius(AHK_LOADOUT);
    for (const facet of AHK_FACETS)
      for (const [x, y] of facet.points)
        expect(radius).toBeGreaterThanOrEqual(
          Math.hypot(x, y) * BUILD_FLIGHT_SCALE,
        );
    const mount = buildMounts(AHK_LOADOUT)[2];
    const pose = weaponPose({ pos: new Vec2(0, 0), rotation: 0 }, mount);
    expect(pose.x).toBeCloseTo(mount.x * BUILD_FLIGHT_SCALE);
    expect(pose.y).toBeCloseTo(mount.y * BUILD_FLIGHT_SCALE);
    expect(radius).toBeGreaterThanOrEqual(
      Math.hypot(pose.muzzleX, pose.muzzleY),
    );
  });
});
