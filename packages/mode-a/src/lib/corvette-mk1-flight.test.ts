import { Vec2 } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import {
  applyBuildEngines,
  buildDrain,
  buyFissionIgnition,
  type FissionIgnitionEvent,
} from "./build-flight";
import { ASSEMBLED_ION_DEFAULTS } from "./schemas/ion";
import { buildStats, defaultLoadout, PARTS } from "./schemas/loadout";
import { Simulation, STEP, stockSettings } from "./simulation";

const idle = { leftThruster: false, rightThruster: false, fire: false };
const left = { ...idle, leftThruster: true };
const right = { ...idle, rightThruster: true };
const both = { ...left, rightThruster: true };
const ship = () => ({
  pos: new Vec2(0, 0),
  vel: new Vec2(0, 0),
  acc: new Vec2(0, 0),
  rotation: 0,
  radius: 16,
});

describe("Corvette Mk.1 flight", () => {
  it("commands every fitted side pair and routes physical exhaust", () => {
    for (const pair1 of [false, true]) {
      const build = defaultLoadout("corvette-mk1");
      build.side = pair1 ? "ion" : null;
      build.stabilizers = false;
      const turn = applyBuildEngines(ship(), build, left, STEP, true);
      expect(turn.left > 0).toBe(pair1);
      expect(turn.right).toBe(0);
      expect(turn.side2[0]).toBeGreaterThan(0);
      expect(turn.side2[1]).toBe(0);
      const forward = applyBuildEngines(ship(), build, both, STEP, true);
      expect(forward.left > 0).toBe(pair1);
      expect(forward.right > 0).toBe(pair1);
      expect(forward.side2.every((v) => v > 0)).toBe(true);
      expect(buildDrain(build, both) - buildDrain(build, idle)).toBeCloseTo(
        (pair1 ? 4 : 2) * PARTS.ion.draw,
      );
      const sim = new Simulation({
        ...stockSettings("corvette-mk1"),
        mode: "practice",
        loadout: build,
      });
      sim.start();
      sim.step(both);
      expect(sim.emitters.filter((e) => e.output > 0)).toHaveLength(
        pair1 ? 4 : 2,
      );
    }
  });
  it("combines pair 2 Plasma thrust without sideways velocity", () => {
    const build = defaultLoadout("corvette-mk1");
    build.side = null;
    build.side2 = "plasma";
    build.stabilizers = false;
    const craft = ship();
    applyBuildEngines(craft, build, both, STEP, true, {
      "side-2-port": 10,
      "side-2-starboard": 10,
    });
    expect(craft.vel.x).toBeGreaterThan(0);
    expect(craft.vel.y).toBe(0);
  });
  it("assists and brakes with all three priced stabilizer pairs", () => {
    const build = defaultLoadout("corvette-mk1");
    const motion = { velocity: 0 };
    const craft = ship();
    const turning = applyBuildEngines(
      craft,
      build,
      left,
      STEP,
      true,
      {},
      1,
      motion,
    );
    expect(turning.stabilizers.filter(Boolean)).toHaveLength(3);
    expect(
      buildDrain(build, left) -
        buildDrain({ ...build, stabilizers: false }, left),
    ).toBeCloseTo(3 * 0.25 * PARTS.ion.draw);
    const before = Math.abs(motion.velocity);
    const braking = applyBuildEngines(
      craft,
      build,
      idle,
      STEP,
      true,
      {},
      1,
      motion,
    );
    expect(braking.stabilizers.filter(Boolean)).toHaveLength(3);
    expect(Math.abs(motion.velocity)).toBeLessThan(before);
  });
  it("linked universal engines add forward force but no torque", () => {
    for (const engine of ["ion", "fusion"] as const) {
      const motions: number[] = [];
      const speeds: number[] = [];
      for (const linked of [false, true]) {
        const build = defaultLoadout("corvette-mk1");
        build.stabilizers = false;
        build.aft[0] = engine;
        build.linkedEngines = linked;
        const craft = ship();
        const motion = { velocity: 0 };
        applyBuildEngines(craft, build, left, STEP, true, {}, 1, motion);
        if (engine === "fusion")
          buyFissionIgnition(
            craft,
            build,
            left,
            { power: 10 },
            motion,
            ASSEMBLED_ION_DEFAULTS,
            PARTS,
            buildStats(build),
            { carrierId: 1, tick: 0, readyAt: {}, events: [] },
          );
        motions.push(motion.velocity);
        speeds.push(craft.vel.x);
      }
      expect(motions[1]).toBeCloseTo(motions[0]);
      expect(speeds[1]).toBeGreaterThan(speeds[0]);
    }
  });
  it("groups commanded Fission nozzles by request and funds all five", () => {
    const build = defaultLoadout("corvette-mk1");
    build.side = build.side2 = "fusion";
    build.stabilizers = false;
    const craft = ship();
    const motion = { velocity: 0 };
    const resources = { power: 10 };
    const frame: {
      carrierId: number;
      tick: number;
      readyAt: Record<string, number>;
      events: FissionIgnitionEvent[];
    } = { carrierId: 1, tick: 0, readyAt: {}, events: [] };
    const fire = (input: typeof idle) =>
      buyFissionIgnition(
        craft,
        build,
        input,
        resources,
        motion,
        ASSEMBLED_ION_DEFAULTS,
        PARTS,
        buildStats(build),
        frame,
      );
    fire(left);
    expect(frame.events).toHaveLength(2);
    frame.tick++;
    fire(both);
    expect(frame.events).toHaveLength(2);
    frame.tick++;
    fire(right);
    expect(frame.events).toHaveLength(4);
    build.aft[0] = "fusion";
    frame.readyAt = {};
    frame.events = [];
    craft.vel.set(0, 0);
    resources.power = 4 * PARTS.fusion.energyPerIgnition;
    fire(both);
    expect(frame.events).toHaveLength(0);
    resources.power = 5 * PARTS.fusion.energyPerIgnition;
    fire(both);
    expect(frame.events).toHaveLength(5);
    expect(resources.power).toBe(0);
  });
});

describe("Playground flight tuning", () => {
  for (const mode of ["survival", "derelicts", "gauntlet"] as const) {
    for (const experimental of ["On", "Off"] as const) {
      it(`${mode} ${experimental} uses effective life support`, () => {
        const build = defaultLoadout("fighter-mk2");
        const sim = new Simulation({
          ...stockSettings("fighter-mk2"),
          loadout: build,
          mode,
          experimental,
          encounters: false,
          arrival: false,
        });
        sim.ship.pos.set(10000, 10000);
        sim.star.mass = 0;
        sim.planets.length = 0;
        sim.start();
        const before = sim.state.resources.power;
        sim.step(idle);
        expect((before - sim.state.resources.power) / STEP).toBeCloseTo(
          experimental === "On" ? 0.72 : 0.8,
          5,
        );
      });
    }
  }
});
