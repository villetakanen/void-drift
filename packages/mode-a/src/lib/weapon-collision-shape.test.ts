import { Vec2 } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { createStar } from "./game-loop";
import { liveShipBody, SalvageSystem } from "./salvage";
import { defaultLoadout } from "./schemas/loadout";

const ship = {
  pos: new Vec2(10, 0),
  vel: new Vec2(0, 0),
  acc: new Vec2(0, 0),
  rotation: 0,
  radius: 5,
};
const shape = {
  radius: 5,
  pieces: [
    [
      [0, -1],
      [4, -1],
      [4, 1],
      [0, 1],
    ],
  ] as const,
};

describe("weapon ship material", () => {
  it("casts through empty bounds and keeps circle geometry when shape is absent", () => {
    const system = new SalvageSystem(defaultLoadout("wasp"), 1);
    const current = liveShipBody(
      1,
      { ...ship, collisionShape: shape },
      100,
      () => {},
    );
    const ranked = liveShipBody(2, ship, 100, () => {});
    expect(system.cast(current, 0, 3, 1, 0, 0, 20)).toBe(Infinity);
    expect(system.cast(ranked, 0, 3, 1, 0, 0, 20)).toBeCloseTo(6);
    expect(system.cast(current, 0, 0, 1, 0, 0, 20)).toBeCloseTo(10);
  });
  it("preserves the prior rotation on a swept adapter", () => {
    const body = liveShipBody(
      1,
      { ...ship, collisionShape: shape },
      100,
      () => {},
      { x: 9, y: 0, rotation: 1 },
    );
    expect(body.previousRotation).toBe(1);
    expect(body.collisionShape).toBe(shape);
  });
  it("uses the nearest ship material for fallback point defence", () => {
    const loadout = defaultLoadout("fighter");
    loadout.hull[0] = "ion-point-defence";
    const system = new SalvageSystem(loadout, 1);
    const shooter = { ...ship, pos: new Vec2(400, 400) };
    const turret = system.weapons.find(
      (weapon) => weapon.kind === "ion-point-defence",
    );
    if (!turret) throw new Error("Missing fitted point defence");
    const target = liveShipBody(
      2,
      { ...ship, pos: new Vec2(450, 400), collisionShape: shape },
      100,
      () => {},
    );
    system.bodies.push(target);
    const result = system.pointDefenceTarget(
      turret,
      shooter,
      createStar("G", 1800, 1000),
      [],
    );
    expect(result?.x).toBeCloseTo(450);
  });
});
