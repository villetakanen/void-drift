import { Vec2 } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import {
  applyBuildEngines,
  buildDrain,
  buyFissionIgnition,
} from "./build-flight";
import { ASSEMBLED_ION_DEFAULTS, STABILIZER_ENERGY } from "./schemas/ion";
import {
  buildStats,
  defaultLoadout,
  flightChassis,
  PARTS,
} from "./schemas/loadout";
import { Simulation, stockSettings } from "./simulation";

const idle = { leftThruster: false, rightThruster: false, fire: false };
const left = { ...idle, leftThruster: true };
const both = { ...left, rightThruster: true };
const ship = () => ({
  pos: new Vec2(0, 0),
  vel: new Vec2(0, 0),
  acc: new Vec2(0, 0),
  rotation: 0,
  radius: 16,
});

describe("Bug flight", () => {
  it("steers without its main engine, then drives and brakes", () => {
    const build = defaultLoadout("bug");
    const craft = ship();
    const motion = { velocity: 0 };
    const turn = applyBuildEngines(
      craft,
      build,
      left,
      1 / 60,
      true,
      {},
      1,
      motion,
    );
    expect(turn.left).toBe(0);
    expect(turn.right).toBe(0);
    expect(turn.stabilizers.filter(Boolean)).toHaveLength(2);
    expect(Math.abs(motion.velocity)).toBeGreaterThan(0);
    const spin = Math.abs(motion.velocity);
    const forward = applyBuildEngines(
      craft,
      build,
      both,
      1 / 60,
      true,
      {},
      1,
      motion,
    );
    expect(forward.left).toBeGreaterThan(0);
    expect(forward.right).toBe(0);
    expect(forward.stabilizers.filter(Boolean)).toHaveLength(2);
    expect(Math.abs(motion.velocity)).toBeLessThan(spin);
    const unpowered = applyBuildEngines(ship(), build, left, 1 / 60, false);
    expect(unpowered.stabilizers.every((duty) => duty === 0)).toBe(true);
    expect(buildDrain(build, left)).toBeCloseTo(
      PARTS.ion.draw * STABILIZER_ENERGY +
        flightChassis(build).lifeSupportDrain,
    );
  });

  it("prices continuous thrust by physical engines rather than input count", () => {
    for (const id of ["bug", "wasp", "fighter"] as const) {
      const build = defaultLoadout(id);
      const base = buildDrain(build, idle);
      const physicalEngines = id === "fighter" ? 2 : 1;
      expect(buildDrain(build, both) - base).toBeCloseTo(
        physicalEngines * PARTS.ion.draw,
      );
    }
  });

  it("routes main and stabilizer output to separate physical emitters", () => {
    const sim = new Simulation({
      ...stockSettings("bug"),
      mode: "practice",
      loadout: defaultLoadout("bug"),
    });
    sim.ship.pos.set(1900, 540);
    sim.start();
    sim.step(left);
    expect(sim.emitters[0].output).toBe(0);
    expect(
      sim.emitters.slice(1).filter((emitter) => emitter.output > 0),
    ).toHaveLength(2);
    sim.step(both);
    expect(sim.emitters[0].output).toBeGreaterThan(0);
    expect(sim.emitters.slice(1).some((emitter) => emitter.output > 0)).toBe(
      true,
    );
  });

  it("buys exactly one centred Fission ignition with finite power", () => {
    const build = defaultLoadout("bug");
    build.side = "fusion";
    const craft = ship();
    const motion = { velocity: 0 };
    const resources = { power: PARTS.fusion.energyPerIgnition };
    const frame = { carrierId: 1, tick: 1, readyAt: {}, events: [] };
    buyFissionIgnition(
      craft,
      build,
      left,
      resources,
      motion,
      ASSEMBLED_ION_DEFAULTS,
      PARTS,
      buildStats(build),
      frame,
    );
    expect(resources.power).toBe(PARTS.fusion.energyPerIgnition);
    buyFissionIgnition(
      craft,
      build,
      both,
      resources,
      motion,
      ASSEMBLED_ION_DEFAULTS,
      PARTS,
      buildStats(build),
      frame,
    );
    expect(resources.power).toBe(0);
    expect(craft.vel.x).toBeGreaterThan(0);
    expect(motion.velocity).toBe(0);
    expect(frame.events).toHaveLength(1);
    buyFissionIgnition(
      craft,
      build,
      both,
      resources,
      motion,
      ASSEMBLED_ION_DEFAULTS,
      PARTS,
      buildStats(build),
      frame,
    );
    expect(frame.events).toHaveLength(1);
  });
});
