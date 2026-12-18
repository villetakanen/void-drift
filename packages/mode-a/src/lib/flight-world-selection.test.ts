import { describe, expect, it } from "vitest";
import { defaultLoadout } from "./schemas/loadout";
import { gameSettings, Simulation, stockSettings } from "./simulation";
import { generateSolarSystem } from "./solar-system";

describe("flight world selection", () => {
  it("freezes only ranked eligible Survival, independently of encounters", () => {
    const settings = gameSettings("wasp");
    for (const encounters of [true, false]) {
      const sim = new Simulation({ ...settings, mode: "survival", encounters });
      expect(sim.star.radius).toBe(
        generateSolarSystem(
          { seed: settings.seed, centerX: 960, centerY: 540 },
          true,
        ).star.radius,
      );
      expect(sim.arenaRadius).toBe(1200);
      expect(sim.droneFlight.arenaRadius).toBe(sim.arenaRadius);
    }
    for (const settings of [
      { ...gameSettings("wasp"), experimental: "On" },
      { ...gameSettings("fighter"), loadout: defaultLoadout("fighter") },
      stockSettings(),
    ]) {
      const sim = new Simulation({ ...settings, mode: "survival" });
      expect(sim.star.radius).toBe(
        generateSolarSystem({ seed: settings.seed, centerX: 960, centerY: 540 })
          .star.radius,
      );
      expect(sim.arenaRadius).toBe(1600);
      expect(sim.droneFlight.arenaRadius).toBe(sim.arenaRadius);
    }
  });

  it.each(["derelicts", "gauntlet"] as const)(
    "uses current rules for %s",
    (mode) => {
      const settings = gameSettings("wasp");
      const sim = new Simulation({ ...settings, mode });
      expect(sim.star.radius).toBe(
        generateSolarSystem({
          seed: settings.seed,
          centerX: 960,
          centerY: 540,
          starSelection: mode === "gauntlet" ? "sirius-b" : "seeded",
        }).star.radius,
      );
      expect(sim.arenaRadius).toBe(1600);
    },
  );
});
