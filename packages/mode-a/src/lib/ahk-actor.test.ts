import { CURRENT_ARENA_RADIUS } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { createAhk, isLiveGauntletActor, stepGauntletActor } from "./gauntlet";
import { gameSettings, Simulation } from "./simulation";

const coast = {
  leftThruster: false,
  rightThruster: false,
  fire: false as const,
};

describe("A/H-K actor", () => {
  it("uses the fixed build and departs only at the boundary after depletion", () => {
    const actor = createAhk(0);
    expect(actor.resources).toEqual({ hull: 80, power: 200 });
    expect(actor.weapons.map((weapon) => weapon.kind)).toEqual([
      "ion-point-defence",
      "drone-launcher",
    ]);
    const sim = new Simulation(gameSettings("fighter"));
    sim.star.pos.set(10000, 10000);
    actor.ship.pos.set(1000, 540);
    actor.ship.vel.set(0, 0);
    actor.resources.power = 0;
    stepGauntletActor(actor, coast, 0.1, sim.star, []);
    expect(actor.objective).toBe("depart");
    expect(isLiveGauntletActor(actor)).toBe(true);
    actor.ship.pos.set(960 + CURRENT_ARENA_RADIUS - 1, 540);
    actor.ship.vel.set(100, 0);
    stepGauntletActor(actor, coast, 0.1, sim.star, []);
    expect(actor.lifecycle).toBe("departed");
    expect(actor.ship.pos.x).toBeGreaterThan(960 + CURRENT_ARENA_RADIUS);
    expect(isLiveGauntletActor(actor)).toBe(false);
  });
});
