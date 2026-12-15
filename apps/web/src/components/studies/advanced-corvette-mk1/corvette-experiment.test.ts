import { EnginePlume, Vec2 } from "@void-drift/core";
import type { Simulation } from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import { corvetteExperiment } from "./corvette-experiment";

function carrier() {
  return {
    ship: {
      pos: new Vec2(0, 0),
      vel: new Vec2(0, 0),
      acc: new Vec2(0, 0),
      rotation: 0,
      radius: 16,
    },
    plume: new EnginePlume(),
  } as unknown as Simulation;
}

describe("Corvette Flight experiment", () => {
  it("validates options and creates independent replay state", () => {
    expect(() =>
      corvetteExperiment({ engines: ["ion", "ion"], stabilizerPairs: 0 }),
    ).toThrow();
    const experiment = corvetteExperiment({
      engines: ["plasma", "ion"],
      stabilizerPairs: 3,
    });
    const a = carrier(),
      b = carrier();
    const first = experiment.create(a),
      second = experiment.create(b);
    for (let i = 0; i < 12; i++) first.step(a, i, { left: true, right: false });
    second.step(b, 0, { left: true, right: false });
    const charges: number[] = [];
    b.plume.inspect((outlet) => {
      if (outlet.style === "plasma") charges.push(outlet.charge ?? 0);
    });
    expect(charges).toHaveLength(1);
    expect(charges[0]).toBeGreaterThan(0);
    expect(charges[0]).toBeLessThan(0.2);
    expect(b.plume.activeCount).toBe(5); // two engines and all three working stabilizers
  });
  it("replays fitted and engines-only comparisons independently", () => {
    const fly = (fitted: boolean) => {
      const sim = carrier();
      const run = corvetteExperiment({
        engines: ["ion", "ion"],
        stabilizerPairs: 2,
        fitted,
      }).create(sim);
      for (let i = 0; i < 60; i++)
        run.step(sim, i, { left: true, right: true });
      return [sim.ship.vel.x, sim.ship.vel.y, sim.ship.rotation];
    };
    expect(fly(true)).toEqual(fly(true));
    expect(fly(false)).toEqual(fly(false));
    expect(fly(true)[0]).toBeLessThan(fly(false)[0]);
  });
  it("does not emit continuous Fission plumes", () => {
    const sim = carrier();
    const run = corvetteExperiment({
      engines: ["fusion", "fusion"],
      stabilizerPairs: 1,
    }).create(sim);
    run.step(sim, 0, { left: true, right: true });
    expect(sim.plume.activeCount).toBe(0);
  });
});
