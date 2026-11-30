import { Vec2 } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { createStar } from "./game-loop";
import { type SalvageBody, SalvageSystem } from "./salvage";
import { defaultLoadout, LoadoutSchema } from "./schemas/loadout";
import { ION_CANNON, POINT_DEFENCE, WEAPONS } from "./schemas/salvage";
import { STEP } from "./simulation";

type Kind = "light-ion-cannon" | "ion-point-defence" | "laser";
const KINDS: Kind[] = ["light-ion-cannon", "ion-point-defence", "laser"];

function fixture(kind: Kind, capacity: number, cannon = false) {
  const loadout = defaultLoadout("fighter");
  loadout.hull[0] = kind;
  if (cannon) loadout.hull[1] = "light-ion-cannon";
  const system = new SalvageSystem(LoadoutSchema.parse(loadout), 2026);
  system.nextPass = Infinity;
  const ship = {
    pos: new Vec2(400, 400),
    vel: new Vec2(0, 0),
    acc: new Vec2(0, 0),
    rotation: 0,
    radius: 1,
  };
  const star = createStar("G", 1800, 1000);
  const resources = { power: capacity, hull: 100 };
  // Ahead of the ship, in reach and in line of every weapon's fixed or tracked aim.
  const target: SalvageBody = {
    id: 1,
    group: 1,
    kind: "wreck",
    x: 450,
    y: 400,
    previousX: 450,
    previousY: 400,
    vx: 0,
    vy: 0,
    radius: 18,
    hull: 100000,
    life: 1000,
    rotation: 0,
  };
  system.bodies.push(target);
  const weapon = system.weapons[0];
  const step = (n: number) => {
    for (let i = 0; i < n; i++)
      system.step(
        STEP,
        ship,
        star,
        resources,
        capacity,
        ship.pos.x,
        ship.pos.y,
        false,
        [],
      );
  };
  return { system, resources, weapon, step };
}

// Long enough for a tracking weapon to turn onto the target.
const WINDOW = 40;

describe("Weapon energy floor", () => {
  it("funds defence before a cannon from the same reserve", () => {
    const f = fixture("ion-point-defence", 100, true);
    f.resources.power = 10 + POINT_DEFENCE.energy;
    f.step(WINDOW);
    expect(f.system.pointDefenceDischarges).toBe(1);
    expect(f.system.ionDischarges).toBe(0);
    expect(f.resources.power).toBe(10);
  });

  const costs = {
    "light-ion-cannon": ION_CANNON.energy,
    "ion-point-defence": POINT_DEFENCE.energy,
    laser: WEAPONS.laser.energy,
  };
  it.each(
    KINDS.flatMap((kind) =>
      [50, 100, 400].map((capacity) => ({ kind, capacity })),
    ),
  )("$kind keeps 10 at capacity $capacity", ({ kind, capacity }) => {
    const boundary = 10 + costs[kind];
    for (const delta of [-0.001, 0, 0.001]) {
      const f = fixture(kind, capacity);
      f.resources.power = boundary + delta;
      f.step(WINDOW);
      if (delta < 0) {
        expect(f.system.energySpent).toBe(0);
        expect(f.resources.power).toBe(boundary + delta);
        expect(f.weapon.readyAt).toBe(0);
      } else {
        expect(f.system.energySpent).toBeCloseTo(costs[kind]);
        expect(f.resources.power).toBeGreaterThanOrEqual(10);
        expect(f.resources.power).toBeCloseTo(10 + delta);
      }
    }
  });
});
