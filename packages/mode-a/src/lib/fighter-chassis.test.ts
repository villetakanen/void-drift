import { expect, it } from "vitest";
import { buildCollisionRadius, buildMounts } from "./build-renderer";
import { CHASSIS, defaultLoadout, LoadoutSchema } from "./schemas/loadout";

it("keeps the saved Fighter's mounts, tuning and contact radius", () => {
  const build = LoadoutSchema.parse(defaultLoadout("fighter"));
  expect(build.chassis).toBe("fighter");
  expect(
    buildMounts(build).map(({ x, y, angle, underHull }) => ({
      x,
      y,
      angle,
      underHull,
    })),
  ).toEqual([
    { x: -7.8, y: -9.75, angle: (26 * Math.PI) / 180, underHull: undefined },
    { x: -7.8, y: 9.75, angle: (-26 * Math.PI) / 180, underHull: undefined },
    { x: 3.25, y: -7.15, angle: 0, underHull: true },
    { x: 3.25, y: 7.15, angle: 0, underHull: true },
    { x: -11.05, y: -3.25, angle: 0, underHull: undefined },
    { x: -11.05, y: 3.25, angle: 0, underHull: undefined },
  ]);
  expect(CHASSIS.fighter).toMatchObject({
    mass: 95,
    baseSpeed: 330,
    angle: 26.000000000000004,
    arm: 9.75,
    sideX: -7.8,
    turnResponse: 2.5,
    length: 31.2,
    width: 13,
  });
  expect(buildCollisionRadius(build)).toBe(31.2);
});
