import { expect, it } from "vitest";
import { PhysicsBench } from "./physics-bench";

it.each(["Legacy", "Current"] as const)(
  "sustains the %s encounter",
  (model) => {
    const bench = new PhysicsBench(model);
    expect(bench.population.gravity).toBe(18);
    for (let i = 0; i < 90; i++) bench.step();
    expect(bench.population.air).toBeGreaterThan(0);
    expect(bench.shots).toBeGreaterThan(0);
    expect(bench.shipContacts).toBeGreaterThan(0);
    expect(bench.planetContacts).toBeGreaterThan(0);
    expect(bench.sim.opponents.every((a) => a.resources.hull === 100)).toBe(
      true,
    );
  },
);

it("changes physical geometry without changing the initial flight or turret targets", () => {
  const current = new PhysicsBench("Current");
  const legacy = new PhysicsBench("Legacy");
  const poses = (bench: PhysicsBench) =>
    bench.sim.opponents.map(({ ship, loadout }) => [
      ship.pos.x,
      ship.pos.y,
      ship.vel.x,
      ship.vel.y,
      ship.rotation,
      ship.collisionShape,
      loadout,
    ]);
  expect(poses(current)).toEqual(poses(legacy));
  expect(current.shapes[0].pieces?.length).toBeGreaterThan(0);
  expect(legacy.shapes[0].pieces).toBeUndefined();
  expect(
    current.sim.opponents.every(
      (a) =>
        a.loadout.side === "ion" && a.weapons[0].kind === "ion-point-defence",
    ),
  ).toBe(true);
  current.step();
  legacy.step();
  expect(current.shots).toEqual(legacy.shots);
  expect(current.sim.opponents[0].engineOutput.left).toBe(0);
  expect(current.sim.opponents[9].engineOutput.left).toBeGreaterThan(0);
});

it.each(["Legacy", "Current"] as const)(
  "runs the mixed fleet with %s physics",
  (model) => {
    const bench = new PhysicsBench(model, "Mixed");
    const ships = bench.sim.opponents;
    expect(bench.population.gravity).toBe(18);
    for (const [id, n] of Object.entries({
      bug: 6,
      wasp: 6,
      "fighter-mk2": 4,
      "corvette-mk1": 2,
    })) {
      expect(ships.filter((a) => a.loadout.chassis === id)).toHaveLength(n);
    }
    for (const [i, a] of ships.entries()) {
      expect(a.loadout.side).toBe("ion");
      expect(a.weapons.map((w) => w.kind)).toEqual(["ion-point-defence"]);
      expect(Boolean(bench.shapes[i].pieces)).toBe(model === "Current");
      for (let j = 0; j < i; j++) {
        const other = ships[j].ship;
        expect(
          Math.hypot(a.ship.pos.x - other.pos.x, a.ship.pos.y - other.pos.y),
        ).toBeGreaterThan(bench.shapes[i].radius + bench.shapes[j].radius);
      }
    }
    for (let i = 0; i < 90; i++) bench.step();
    expect(bench.shots).toBeGreaterThan(0);
    expect(bench.shipContacts).toBeGreaterThan(0);
    expect(bench.planetContacts).toBeGreaterThan(0);
    expect(
      ships.every(
        (a) => a.resources.hull === 100 && Number.isFinite(a.ship.pos.x),
      ),
    ).toBe(true);
  },
);
