import { Vec2 } from "@void-drift/core";
import { expect, it } from "vitest";
import { createStar } from "./game-loop";
import { liveShipBody, SalvageSystem } from "./salvage";
import { defaultLoadout } from "./schemas/loadout";
import { DRONE_LAUNCHER } from "./schemas/salvage";
import { acquireFleetTargets, PLAYER_BODY_ID } from "./targeting";

it("acquires at the inclusive centre-to-centre launch boundary", () => {
  const loadout = defaultLoadout("fighter");
  loadout.hull[0] = "drone-launcher";
  const system = new SalvageSystem(loadout, 1);
  const ship = (x: number) => ({
    pos: new Vec2(x, 0),
    vel: new Vec2(0, 0),
    acc: new Vec2(0, 0),
    radius: 10,
    rotation: 0,
  });
  const weapon = system.weapons.find((w) => w.kind === "drone-launcher");
  if (!weapon) throw new Error("Launcher absent");
  for (const [distance, expected] of [
    [DRONE_LAUNCHER.range - 1, true],
    [DRONE_LAUNCHER.range, true],
    [DRONE_LAUNCHER.range + 1, false],
  ] as const) {
    const target = liveShipBody(PLAYER_BODY_ID, ship(distance), 100, () => {});
    const selection = acquireFleetTargets(
      [target],
      [{ system, ship: ship(0), shooterId: 456 }],
      createStar("G", 10000, 10000),
      [],
      1,
    ).get(system);
    expect(selection?.targets.get(weapon)?.id === target.id).toBe(expected);
  }
});

it("restricts only launcher selection in the shared fleet pass", () => {
  const loadout = defaultLoadout("fighter");
  loadout.hull[0] = "drone-launcher";
  loadout.hull[1] = "ion-point-defence";
  const system = new SalvageSystem(loadout, 1);
  const ship = (x: number) => ({
    pos: new Vec2(x, 0),
    vel: new Vec2(0, 0),
    acc: new Vec2(0, 0),
    radius: 10,
    rotation: 0,
  });
  const near = liveShipBody(123, ship(20), 100, () => {});
  const player = liveShipBody(PLAYER_BODY_ID, ship(100), 100, () => {});
  const metrics = {
    bodyVisits: 0,
    comparisons: 0,
    acquisitionMs: 0,
    contactMs: 0,
  };
  const selection = acquireFleetTargets(
    [near, player],
    [
      {
        system,
        ship: ship(0),
        shooterId: 456,
        launcherTargetId: PLAYER_BODY_ID,
      },
    ],
    createStar("G", 10000, 10000),
    [],
    1,
    metrics,
  ).get(system);
  const launcher = system.weapons.find(
    (weapon) => weapon.kind === "drone-launcher",
  );
  const defence = system.weapons.find(
    (weapon) => weapon.kind === "ion-point-defence",
  );
  expect(launcher && selection?.targets.get(launcher)?.id).toBe(PLAYER_BODY_ID);
  expect(defence && selection?.targets.get(defence)?.id).toBe(near.id);
  expect(metrics.bodyVisits).toBe(2);

  const mk1Metrics = {
    bodyVisits: 0,
    comparisons: 0,
    acquisitionMs: 0,
    contactMs: 0,
  };
  const mk1Selection = acquireFleetTargets(
    [near, player],
    [
      {
        system,
        ship: ship(0),
        shooterId: 456,
        launcherTargetId: PLAYER_BODY_ID,
        pointDefenceEnemyHullsOnly: true,
      },
    ],
    createStar("G", 10000, 10000),
    [],
    1,
    mk1Metrics,
  ).get(system);
  expect(launcher && mk1Selection?.targets.get(launcher)?.id).toBe(
    PLAYER_BODY_ID,
  );
  expect(defence && mk1Selection?.targets.get(defence)?.id).toBe(
    PLAYER_BODY_ID,
  );
  expect(mk1Metrics.bodyVisits).toBe(2);
});
