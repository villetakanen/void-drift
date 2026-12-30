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
// Mount centres in WU from the same release, keyed independently of draw order.
const centres: Record<
  (typeof fleet)[number][0],
  Record<string, readonly [number, number]>
> = {
  wasp: { "hull-0": [0.975, -7.8], "hull-1": [0.975, 7.8], left: [-11.375, 0] },
  scout: {
    left: [6.825, -3.9],
    right: [6.825, 3.9],
    "hull-0": [0.65, 0],
    "aft-0": [-9.425, 0],
  },
  fighter: {
    left: [-7.8, -9.75],
    right: [-7.8, 9.75],
    "hull-0": [3.25, -7.15],
    "hull-1": [3.25, 7.15],
    "aft-0": [-11.05, -3.25],
    "aft-1": [-11.05, 3.25],
  },
  "fighter-mk2": {
    left: [-7.613588588589, -9.75],
    right: [-7.613588588589, 9.75],
    "hull-0": [3.436411411411, -7.15],
    "hull-1": [3.436411411411, 7.15],
    "aft-0": [-10.863588588589, -3.25],
    "aft-1": [-10.863588588589, 3.25],
  },
  corvette: {
    left: [14.625, -7.8],
    right: [14.625, 7.8],
    "hull-0": [29.575, 0],
    "hull-1": [0.325, 0],
    "hull-2": [-8.125, 0],
    "aft-0": [-22.1, -7.15],
    "aft-1": [-17.875, 0],
    "aft-2": [-22.1, 7.15],
  },
  "corvette-mk1": {
    "side-1-port": [-4.875, -11.7],
    "side-1-starboard": [-4.875, 11.7],
    "side-2-port": [-12.35, -10.075],
    "side-2-starboard": [-12.35, 10.075],
    "equip-05": [26.325, -4.55],
    "equip-06": [26.325, 4.55],
    "equip-07": [0.975, -9.75],
    "equip-08": [0.975, 9.75],
    "univ-09": [-6.825, -4.225],
    "univ-10": [-6.825, 4.225],
  },
  fiddler: {
    left: [-0.65, -15.275],
    right: [-0.65, 15.275],
    "aft-0": [-25.35, -5.2],
    "aft-1": [-25.35, 5.2],
    "hull-0": [33.8, -10.075],
    "hull-1": [33.8, 10.075],
    "hull-2": [18.85, -10.075],
    "hull-3": [18.85, 10.075],
    "hull-4": [-13, 0],
  },
  bug: { "hull-0": [-1.7875, 0], left: [-10.2375, 0] },
  "ahk-mk1": {
    left: [-9.425, -7.15],
    right: [-9.425, 7.15],
    "aft-0": [-8.125, -4.225],
    "aft-1": [-8.125, 4.225],
  },
};
for (const [id, length, beam, radius, turn] of fleet) {
  it(`keeps the released ${id} geometry and steering`, () => {
    const build = id === "ahk-mk1" ? AHK_LOADOUT : starterLoadout(id);
    const mounts = buildMounts(build);
    expect(mounts.map((m) => m.key).sort()).toEqual(
      Object.keys(centres[id]).sort(),
    );
    for (const mount of mounts) {
      const [x, y] = centres[id][mount.key];
      expect(mount.x, mount.key).toBeCloseTo(x, 10);
      expect(mount.y, mount.key).toBeCloseTo(y, 10);
    }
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
