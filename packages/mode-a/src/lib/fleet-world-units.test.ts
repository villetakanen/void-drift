import { Vec2 } from "@void-drift/core";
import { expect, it } from "vitest";
import {
  buildCollisionRadius,
  buildHullPoints,
  buildMounts,
  buildNozzlePose,
  weaponPose,
} from "./build-renderer";
import { AHK_LOADOUT, buildStats, starterLoadout } from "./schemas/loadout";

// Captured from v0.8.5 (631f0ce0). Hull spans exclude fittings. Contact includes them.
// Chassis, forward span, beam, contact radius (WU), starter turn rate.
const fleet = [
  ["wasp", 32.175, 23.4, 19.127023907819, 6.628054070994],
  ["scout", 33.8, 27.3, 20.728784334833, 8.743541975144],
  ["fighter", 47.45, 26, 31.2, 1.915682225894],
  ["fighter-mk2", 47.822822822823, 26, 31.386411411411, 1.925962750828],
  ["corvette", 59.8, 27.3, 35.826499820043, 3.027782582016],
  ["corvette-mk1", 60.125, 34.125, 32.6625, 2.206047647341],
  [
    "fiddler",
    80.076176470588,
    39.367058823529,
    42.053109799894,
    1.062439878591,
  ],
  ["bug", 28.925, 13.0, 17.422576768377, 14.504889416229],
  ["ahk-mk1", 28.530973451327, 26, 20.55744224491, null],
] as const;
for (const [id, length, beam, radius, turn] of fleet) {
  it(`keeps the released ${id} geometry and steering`, () => {
    const build = id === "ahk-mk1" ? AHK_LOADOUT : starterLoadout(id);
    const points = buildHullPoints(id);
    for (const [axis, expected] of [
      [0, length],
      [1, beam],
    ] as const) {
      const coordinates = points.map((point) => point[axis]);
      expect(Math.max(...coordinates) - Math.min(...coordinates)).toBeCloseTo(
        expected,
        10,
      );
    }
    expect(buildCollisionRadius(build)).toBeCloseTo(radius, 10);
    if (turn !== null) expect(buildStats(build).turnRate).toBeCloseTo(turn, 10);
  });
}
it("registers both Wasp muzzles and the ion nozzle at the released world positions", () => {
  const build = starterLoadout("wasp");
  const [defence, cannon, engine] = buildMounts(build);
  const ship = { pos: new Vec2(0, 0), rotation: 0 };
  expect(weaponPose(ship, defence)).toMatchObject({
    x: 0.975,
    y: -7.8,
    muzzleX: expect.closeTo(8.202626119546332, 10),
    muzzleY: expect.closeTo(-7.749227176123474, 10),
  });
  expect(weaponPose(ship, cannon)).toMatchObject({
    x: 0.975,
    y: 7.8,
    muzzleX: expect.closeTo(11.855, 10),
    muzzleY: expect.closeTo(7.856647087445317, 10),
  });
  expect(buildNozzlePose(build, engine)).toMatchObject({
    x: expect.closeTo(-18.525, 10),
    y: 0,
  });
});
