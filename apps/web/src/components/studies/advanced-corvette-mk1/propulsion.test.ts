import { Vec2 } from "@void-drift/core";
import {
  applyBuildEngines,
  buildDrain,
  defaultLoadout,
  flightChassis,
} from "@void-drift/mode-a";
import { expect, it } from "vitest";
import { CORVETTE_DEFAULT, estimate, FIGHTER_REFERENCE } from "./propulsion";

it("matches the initial production Fighter response and propulsion drain", () => {
  const dt = 0.00001;
  const input = { leftThruster: true, rightThruster: false, fire: false };
  for (const stabilizers of [false, true]) {
    const build = {
      ...defaultLoadout("fighter-mk2"),
      side: "ion" as const,
      aft: ["ion" as const, "ion" as const],
      hull: [null, null],
      linkedEngines: false,
      stabilizers,
    };
    const ship = {
      pos: new Vec2(0, 0),
      vel: new Vec2(0, 0),
      acc: new Vec2(0, 0),
      rotation: 0,
      radius: 1,
    };
    const motion = { velocity: 0 };
    applyBuildEngines(ship, build, input, dt, true, {}, 1, motion);
    const result = estimate(FIGHTER_REFERENCE, stabilizers);
    expect(((motion.velocity / dt) * 180) / Math.PI).toBeCloseTo(
      result.angularAcceleration,
      8,
    );
    // Production integrates rotation before the linear impulse.
    const forward =
      ship.vel.x * Math.cos(ship.rotation) +
      ship.vel.y * Math.sin(ship.rotation);
    const lateral =
      -ship.vel.x * Math.sin(ship.rotation) +
      ship.vel.y * Math.cos(ship.rotation);
    expect(forward / dt).toBeCloseTo(result.forwardAcceleration, 8);
    expect(lateral / dt).toBeCloseTo(result.lateralAcceleration, 8);
    expect(
      buildDrain(build, input, 0, dt) - flightChassis(build).lifeSupportDrain,
    ).toBeCloseTo(result.energyPerSecond, 8);
  }
});

it("accounts for four engines in either proposed fitting", () => {
  expect(estimate(FIGHTER_REFERENCE).mass).toBe(135);
  expect(estimate(CORVETTE_DEFAULT).mass).toBe(167);
  expect(estimate(CORVETTE_DEFAULT).straightEnergyPerSecond).toBe(7);
});
