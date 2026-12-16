import {
  buildMounts,
  defaultLoadout,
  PARTS,
  Simulation,
  stockSettings,
} from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";

function flight(source: "fusion" | "plasma" | "stabilizers") {
  const build = defaultLoadout(source === "stabilizers" ? "fiddler" : "wasp");
  if (source !== "stabilizers") build.side = source;
  build.linkedEngines = false;
  const sim = new Simulation({
    ...stockSettings(build.chassis),
    loadout: build,
    mode: "derelicts",
    encounters: false,
    experimental: "On",
  });
  sim.start();
  return sim;
}
function step(sim: Simulation, left: boolean, right = left) {
  sim.step({ leftThruster: left, rightThruster: right, fire: false });
}

describe("sound studio staging assumptions", () => {
  it("reports interrupted plasma charge before output", () => {
    const sim = flight("plasma");
    for (let i = 0; i < 8; i++) step(sim, true);
    expect(sim.emitters.some((e) => (e.charge ?? 0) > 0)).toBe(true);
    expect(sim.emitters.slice(0, 2).every((e) => e.output === 0)).toBe(true);
    step(sim, false);
    expect(sim.emitters.every((e) => !e.charge)).toBe(true);
  });
  it("reports a paid Fission event but not a request in recovery", () => {
    const sim = flight("fusion");
    step(sim, true);
    expect(sim.fissionIgnitions.length).toBeGreaterThan(0);
    step(sim, false);
    step(sim, true);
    expect(sim.fissionIgnitions).toHaveLength(0);
  });
  it("uses unlinked Fiddler corrections without main output", () => {
    const sim = flight("stabilizers");
    step(sim, true, false);
    expect(sim.engineOutput.stabilizers.some((value) => value > 0)).toBe(true);
    const loadout = sim.settings.loadout;
    if (!loadout) throw new Error("Expected a fitted ship");
    const count = buildMounts(loadout).filter(
      (m) => m.part && PARTS[m.part].category === "E",
    ).length;
    expect(sim.emitters.slice(0, count).every((e) => e.output === 0)).toBe(
      true,
    );
  });
});
