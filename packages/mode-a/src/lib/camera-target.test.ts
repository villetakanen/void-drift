import { expect, it } from "vitest";
import { selectCameraTarget } from "./camera-target";
import { createPirate } from "./gauntlet";
import type { SalvageBody } from "./salvage";
import { gameSettings, Simulation } from "./simulation";

it("switches from a nearer wreck to a live enemy when the wreck breaks up", () => {
  const simulation = new Simulation(gameSettings());
  const salvage = simulation.salvage;
  if (!salvage) throw new Error("Expected salvage in Survival");
  simulation.ship.pos.set(420, 540);
  simulation.star.pos.set(421, 540);

  const enemy = createPirate(0);
  enemy.ship.pos.set(400, 570);
  simulation.opponents.push(enemy);
  const wreck: SalvageBody = {
    id: 100,
    group: 1,
    kind: "wreck",
    x: 450,
    y: 540,
    previousX: 450,
    previousY: 540,
    vx: 0,
    vy: 0,
    radius: 18,
    hull: 85,
    rotation: 0,
  };
  const fragment: SalvageBody = { ...wreck, id: 101, kind: "fragment", x: 425 };
  const cell: SalvageBody = { ...wreck, id: 102, kind: "cell", x: 424 };
  salvage.bodies.push(wreck, fragment, cell);

  expect(selectCameraTarget(simulation)).toEqual({ x: 450, y: 540 });
  salvage.applyDamage(wreck, wreck.hull);
  expect(selectCameraTarget(simulation)).toEqual({ x: 400, y: 570 });
  enemy.resources.hull = 0;
  expect(selectCameraTarget(simulation)).toBeUndefined();
});

it("skips a departed enemy and finds the closest of the remaining ships", () => {
  const simulation = new Simulation(gameSettings());
  simulation.ship.pos.set(420, 540);
  const departed = createPirate(0);
  departed.lifecycle = "departed";
  departed.ship.pos.set(421, 540);
  const first = createPirate(0, 1, undefined, "pirate-2");
  first.ship.pos.set(460, 540);
  const closest = createPirate(0, 1, undefined, "pirate-3");
  closest.ship.pos.set(390, 540);
  simulation.opponents.push(departed, first, closest);

  expect(selectCameraTarget(simulation)).toEqual({ x: 390, y: 540 });
});
