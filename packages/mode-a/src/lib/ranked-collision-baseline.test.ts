import { describe, expect, it } from "vitest";
import { createPirate } from "./gauntlet";
import { isRankedRun } from "./ranked-run";
import { gameSettings, Simulation } from "./simulation";

const idle = { leftThruster: false, rightThruster: false, fire: false };

function rankedSimulation() {
  const settings = {
    ...gameSettings("wasp"),
    mode: "survival",
    experimental: "Off",
    encounters: false,
    seed: 2026,
  } as const;
  expect(
    isRankedRun(settings.mode, settings.loadout, settings.experimental),
  ).toBe(true);
  return new Simulation(settings);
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
    expect(sim.ship.pos.x).toBeCloseTo(1031.7575755276155, 8);
    expect(sim.ship.pos.y).toBeCloseTo(753.1309932913823, 8);
    expect(sim.ship.vel.x).toBeCloseTo(70.52416406118303, 8);
    expect(sim.ship.vel.y).toBeCloseTo(-11.0655921535873, 8);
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
    expect(sim.ship.pos.x).toBeCloseTo(1198.833086175647, 8);
    expect(sim.ship.vel.x).toBeCloseTo(-40.01482946119623, 8);
    expect(sim.state.resources.hull).toBeCloseTo(95, 8);
    expect(pirate.ship.pos.x).toBeCloseTo(1239.5222277516311, 8);
    expect(pirate.ship.vel.x).toBeCloseTo(9.985170538803757, 8);
    expect(pirate.resources.hull).toBe(95);
  });
});
