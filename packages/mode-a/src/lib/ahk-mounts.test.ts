import {
  AHK_MK1_DRAWING,
  STABILIZER_OUTLET_DEPTH,
  Vec2,
} from "@void-drift/core";
import { describe, expect, it } from "vitest";
import {
  buildCollisionRadius,
  buildMounts,
  buildNozzlePose,
  buildPlumeEmitters,
  weaponPose,
} from "./build-renderer";
import { AHK_LOADOUT } from "./schemas/loadout";
import { AHK_STABILIZERS, lhiStabilizers } from "./stabilizers";

describe("A/H-K mounts and collision", () => {
  it("keeps the fixed fitting and both stabilizer pairs at their selected poses", () => {
    const mounts = buildMounts(AHK_LOADOUT);
    expect(
      mounts.map(({ x, y, part, underHull }) => [x, y, part, underHull]),
    ).toEqual([
      [-9.425, -7.15, "heavy-ion", true],
      [-9.425, 7.15, "heavy-ion", true],
      [-8.125, -4.225, "ion-point-defence", false],
      [-8.125, 4.225, "drone-launcher", false],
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
        expect(emitter.x).toBeCloseTo(
          pair.x - STABILIZER_OUTLET_DEPTH * pair.fx,
        );
        expect(emitter.y).toBeCloseTo(
          side * (pair.y + STABILIZER_OUTLET_DEPTH * pair.fy),
        );
        expect(emitter.angle).toBeCloseTo(Math.atan2(-side * pair.fy, pair.fx));
      }
    }
    expect(lhiStabilizers(AHK_LOADOUT.chassis)).toBeNull();
  });

  it("uses hull and fitting geometry for collision and weapon poses", () => {
    const radius = buildCollisionRadius(AHK_LOADOUT);
    for (const facet of AHK_MK1_DRAWING.facets)
      for (const [x, y] of facet.points)
        expect(radius).toBeGreaterThanOrEqual(Math.hypot(x, y));
    const mount = buildMounts(AHK_LOADOUT)[2];
    const pose = weaponPose({ pos: new Vec2(0, 0), rotation: 0 }, mount);
    expect(pose.x).toBeCloseTo(mount.x);
    expect(pose.y).toBeCloseTo(mount.y);
    expect(radius).toBeGreaterThanOrEqual(
      Math.hypot(pose.muzzleX, pose.muzzleY),
    );
  });
});
