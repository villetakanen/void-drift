import { describe, expect, it } from "vitest";
import { createPirate, NO_PILOT_COMMAND } from "./gauntlet";
import { gameSettings, Simulation } from "./simulation";

const still = { leftThruster: false, rightThruster: false, fire: false };

describe("Survival wrap and ship rams", () => {
  it.each(["player", "pirate", "pirate pair"] as const)(
    "does not sweep a wrapping %s across the arena in Playground On",
    (wrapping) => {
      const sim = new Simulation({
        ...gameSettings("wasp"),
        mode: "survival",
        experimental: "On",
        encounters: false,
        arrival: false,
      });
      sim.star.pos.set(10000, 10000);
      sim.planets.length = 0;
      const first = createPirate(0);
      first.lifecycle = "active";
      first.ship.pos.set(1500, 540);
      first.ship.vel.set(0, 0);
      for (const weapon of first.weapons) weapon.readyAt = Infinity;
      sim.opponents.push(first);
      sim.ship.pos.set(1500, 1100);
      sim.ship.vel.set(0, 0);
      if (wrapping === "player") {
        sim.ship.pos.set(960 + sim.arenaRadius + 1, 540);
        sim.ship.vel.set(100, 0);
      } else {
        const moving = wrapping === "pirate" ? first : createPirate(0, 2);
        if (moving !== first) {
          moving.lifecycle = "active";
          for (const weapon of moving.weapons) weapon.readyAt = Infinity;
          sim.opponents.push(moving);
        } else {
          sim.ship.pos.set(1500, 540);
        }
        moving.ship.pos.set(960 + sim.arenaRadius + 1, 540);
        moving.ship.vel.set(100, 0);
      }
      sim["opponentCommands"] = sim.opponents.map(() => NO_PILOT_COMMAND);
      sim["opponentPlans"] = sim.opponents.map(() => null);
      const playerHull = sim.state.resources.hull;
      const hulls = sim.opponents.map((actor) => actor.resources.hull);
      sim.start();
      sim.step(still);
      const movingShip =
        wrapping === "player" ? sim.ship : sim.opponents.at(-1)?.ship;
      expect(movingShip?.pos.x).toBeLessThan(960 - sim.arenaRadius + 30);
      expect(sim.state.resources.hull).toBe(playerHull);
      expect(sim.opponents.map((actor) => actor.resources.hull)).toEqual(hulls);
    },
  );
});
