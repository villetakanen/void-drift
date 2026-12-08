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
    { x: -12, y: -15, angle: (26 * Math.PI) / 180, underHull: undefined },
    { x: -12, y: 15, angle: (-26 * Math.PI) / 180, underHull: undefined },
    { x: 5, y: -11, angle: 0, underHull: true },
    { x: 5, y: 11, angle: 0, underHull: true },
    { x: -17, y: -5, angle: 0, underHull: undefined },
    { x: -17, y: 5, angle: 0, underHull: undefined },
  ]);
  expect(CHASSIS.fighter).toMatchObject({
    mass: 95,
    baseSpeed: 330,
    angle: 26.000000000000004,
    arm: 15,
    sideX: -12,
    turnResponse: 2.5,
    length: 48,
    width: 20,
  });
  expect(buildCollisionRadius(build)).toBe(48 * 0.65);
});
