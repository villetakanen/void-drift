import { describe, expect, it } from "vitest";
import { createPirate } from "./gauntlet";
import { gameSettings, Simulation } from "./simulation";

const idle = { leftThruster: false, rightThruster: false, fire: false };

function rankedSimulation() {
  return new Simulation({
    ...gameSettings("fighter"),
    mode: "survival",
    experimental: "Off",
    encounters: false,
    seed: 2026,
  });
}

describe("ranked Survival collision baseline", () => {
  it("preserves the seasonal planet bounce", () => {
    const sim = rankedSimulation();
    const planet = sim.planets[0];
    sim.planets.splice(1);
    sim.start();
    sim.ship.pos.set(
      planet.pos.x + planet.radius + sim.ship.radius - 1,
      planet.pos.y,
    );
    sim.ship.vel.set(-100, 0);
    sim.step(idle);
    expect(sim.ship.pos.x).toBeCloseTo(1174.273037546773, 8);
    expect(sim.ship.pos.y).toBeCloseTo(1646.4674396762414, 8);
    expect(sim.ship.vel.x).toBeCloseTo(76.19053185669213, 8);
    expect(sim.ship.vel.y).toBeCloseTo(-0.006108425120964624, 8);
    expect(sim.state.resources.hull).toBe(93);
  });

  it("preserves the seasonal ship contact", () => {
    const sim = rankedSimulation();
    sim.planets.length = 0;
    sim.star.pos.set(10000, 10000);
    const pirate = createPirate(
      0,
      1,
      sim.settings.ion,
      "pirate-1",
      sim.arenaRadius,
    );
    pirate.lifecycle = "active";
    sim.opponents.push(pirate);
    // Normally populated alongside opponents by the encounter scheduler.
    (
      sim as unknown as { opponentCommands: (typeof idle)[] }
    ).opponentCommands.push(idle);
    sim.start();
    sim.ship.pos.set(1200, 540);
    sim.ship.vel.set(100, 0);
    pirate.ship.pos.set(1200 + sim.ship.radius + pirate.ship.radius - 1, 540);
    pirate.ship.vel.set(-100, 0);
    sim.step(idle);
    expect(sim.ship.pos.x).toBeCloseTo(1199.3939166353741, 8);
    expect(sim.ship.vel.x).toBeCloseTo(-6.365001877581676, 8);
    expect(sim.state.resources.hull).toBeCloseTo(78.98389065567686, 8);
    expect(pirate.ship.pos.x).toBeCloseTo(1252.1560343035396, 8);
    expect(pirate.ship.vel.x).toBeCloseTo(43.634998122418324, 8);
    expect(pirate.resources.hull).toBe(95);
  });
});
