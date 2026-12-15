import { Vec2 } from "@void-drift/core";
import { PARTS } from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import { CorvetteOptionsSchema, corvetteStepper } from "./corvette-flight";
import { CORVETTE_DEFAULT, estimate } from "./propulsion";

const ids = ["ion", "heavy-ion", "service-ion", "plasma", "fusion"] as const;
const ship = () => ({
  pos: new Vec2(0, 0),
  vel: new Vec2(0, 0),
  acc: new Vec2(0, 0),
  rotation: 0,
  radius: 16,
});
const both = { left: true, right: true };
const left = { left: true, right: false };
const idle = { left: false, right: false };

describe("Corvette study flight", () => {
  it("validates the full 75 fittings and flies each deterministically", () => {
    for (const a of ids)
      for (const b of ids)
        for (const stabilizerPairs of [1, 2, 3]) {
          const options = { engines: [a, b], stabilizerPairs };
          expect(CorvetteOptionsSchema.safeParse(options).success).toBe(true);
          const run = () => {
            const model = corvetteStepper(options);
            const vessel = ship();
            const outputs = Array.from({ length: 60 }, (_, i) =>
              model.step(vessel, i < 30 ? left : idle),
            );
            return {
              velocity: [vessel.vel.x, vessel.vel.y],
              rotation: vessel.rotation,
              spin: model.spin,
              outputs,
            };
          };
          const first = run();
          expect(Number.isFinite(first.velocity[0])).toBe(true);
          expect(first).toEqual(run());
        }
    expect(
      CorvetteOptionsSchema.safeParse({
        engines: ["ion", "ion"],
        stabilizerPairs: 0,
      }).success,
    ).toBe(false);
    expect(() =>
      corvetteStepper({ engines: ["fusion", "unknown"], stabilizerPairs: 2 }),
    ).toThrow();
  });
  it("uses fitted masses, signed steering and physical nozzle commands", () => {
    const model = corvetteStepper({
      engines: ["ion", "heavy-ion"],
      stabilizerPairs: 2,
    });
    expect(model.mass).toBe(
      127 + 2 * (PARTS.ion.mass + PARTS["heavy-ion"].mass),
    );
    expect(model.inertia).toBe(model.mass * CORVETTE_DEFAULT.inertiaPerMass);
    const vessel = ship();
    const out = model.step(vessel, left);
    expect(out.engines.map((p) => p.map((n) => n.output > 0))).toEqual([
      [true, false],
      [true, false],
    ]);
    expect(out.stabilizers).toHaveLength(2);
    expect(model.spin).toBeGreaterThan(0);
    expect(vessel.pos.x).toBe(0);
    for (let i = 0; i < 120; i++) model.step(vessel, idle);
    expect(model.spin).toBe(0);
  });
  it("tracks the 02.6 Light ion initial estimate and remains symmetric straight", () => {
    const model = corvetteStepper({
      engines: ["ion", "ion"],
      stabilizerPairs: 3,
    });
    const vessel = ship();
    model.step(vessel, left);
    expect(model.spin / (1 / 60) / (Math.PI / 180)).toBeCloseTo(
      estimate(CORVETTE_DEFAULT).angularAcceleration,
      5,
    );
    const straight = ship();
    const m = corvetteStepper({ engines: ["ion", "ion"], stabilizerPairs: 3 });
    for (let i = 0; i < 600; i++) m.step(straight, both);
    expect(straight.vel.y).toBeCloseTo(0, 10);
    expect(m.spin).toBe(0);
    expect(straight.vel.mag()).toBeLessThanOrEqual(m.ceiling);
  });
  it("compares the active default payload for every engine pair", () => {
    for (const a of ids)
      for (const b of ids) {
        const options = { engines: [a, b], stabilizerPairs: 3 };
        const bare = corvetteStepper(options);
        const fitted = corvetteStepper({ ...options, fitted: true });
        expect(fitted.mass - bare.mass).toBe(91.5);
        expect(fitted.inertia).toBe(
          fitted.mass * CORVETTE_DEFAULT.inertiaPerMass,
        );
        expect(fitted.ceiling).toBe(bare.ceiling);
      }
    const options = { engines: ["ion", "ion"], stabilizerPairs: 3 };
    const bare = corvetteStepper(options);
    const fitted = corvetteStepper({ ...options, fitted: true });
    expect([bare.mass, fitted.mass]).toEqual([167, 258.5]);
    const a = ship(),
      b = ship();
    bare.step(a, both);
    fitted.step(b, both);
    expect(b.vel.mag()).toBeLessThan(a.vel.mag());
    const c = ship(),
      d = ship();
    bare.step(c, left);
    fitted.step(d, left);
    expect(Math.abs(fitted.spin)).toBeLessThan(Math.abs(bare.spin));
    expect(
      CorvetteOptionsSchema.safeParse({ ...options, fitted: "yes" }).success,
    ).toBe(false);
  });
  it("charges plasma independently and resets on release", () => {
    const model = corvetteStepper({
      engines: ["plasma", "ion"],
      stabilizerPairs: 1,
    });
    const vessel = ship();
    for (let i = 0; i < 12; i++)
      expect(model.step(vessel, left).engines[0][0].output).toBe(0);
    const firing = model.step(vessel, left);
    expect(firing.engines[0][0].output).toBeGreaterThan(0);
    expect(firing.engines[0][1].charge).toBe(0);
    model.step(vessel, idle);
    expect(model.step(vessel, left).engines[0][0].output).toBe(0);
  });
  it("predicts synchronized Fission kicks with recovery, not continuous thrust", () => {
    const model = corvetteStepper({
      engines: ["fusion", "fusion"],
      stabilizerPairs: 1,
    });
    const vessel = ship();
    expect(model.step(vessel, left).engines.map((p) => p[0].kick > 0)).toEqual([
      true,
      true,
    ]);
    for (let i = 1; i < PARTS.fusion.recoveryTicks; i++) {
      const out = model.step(vessel, both);
      expect(
        out.engines.flat().every((n) => n.kick === 0 && n.output === 0),
      ).toBe(true);
    }
    const next = model.step(vessel, both);
    expect(next.engines.flat().every((n) => n.kick > 0)).toBe(true);
  });
});
