import { describe, expect, it } from "vitest";
import {
  antipodalWrap,
  bounceOffSurface,
  CURRENT_ARENA_RADIUS,
  getPlanetInfluenceRadius,
  MassWellSchema,
  massWellAcceleration,
  massWellPull,
  massWellReach,
  planetPull,
  type Star,
  starPull,
  Vec2,
} from "./Physics";

// Contract: docs/specs/game/world/gravity-field/spec.md.
describe("mass well law", () => {
  const mass = 2400;
  const cutoff = 50;
  const FALLOFFS = ["inverse-square", "inverse"] as const;

  it("pulls by the law inside reach and nothing at or beyond it", () => {
    for (const falloff of FALLOFFS) {
      const reach = massWellReach(mass, cutoff, falloff);
      for (const d of [reach / 10, reach / 2, reach * 0.99])
        expect(massWellAcceleration(d, mass, cutoff, falloff)).toBeCloseTo(
          massWellPull(d, mass, falloff),
          9,
        );
      expect(massWellAcceleration(reach, mass, cutoff, falloff)).toBe(0);
      expect(massWellAcceleration(reach * 2, mass, cutoff, falloff)).toBe(0);
    }
  });

  it("translates both sampling distance and hard cutoff for either falloff", () => {
    for (const falloff of FALLOFFS) {
      const delta = 13.5;
      const reach = massWellReach(mass, cutoff, falloff, delta);
      expect(reach).toBe(massWellReach(mass, cutoff, falloff) + delta);
      expect(
        massWellAcceleration(47 + delta, mass, cutoff, falloff, delta),
      ).toBe(massWellAcceleration(47, mass, cutoff, falloff));
      expect(
        massWellAcceleration(reach - 0.001, mass, cutoff, falloff, delta),
      ).toBeGreaterThan(0);
      expect(massWellAcceleration(reach, mass, cutoff, falloff, delta)).toBe(0);
      expect(
        massWellAcceleration(reach + 1, mass, cutoff, falloff, delta),
      ).toBe(0);
    }
  });

  it("applies translated reach and physical contact boundaries to bodies", () => {
    const well = {
      mass: 870,
      cutoff: 20,
      falloff: "inverse-square" as const,
      radiusDelta: 13.5,
    };
    const planet = {
      pos: new Vec2(0, 0),
      orbitCenter: new Vec2(0, 0),
      orbitRadius: 0,
      orbitSpeed: 0,
      orbitAngle: 0,
      initialAngle: 0,
      radius: 40.5,
      mass: 870,
      color: "#fff",
      type: "rock",
      massWell: well,
    };
    const star: Star = {
      pos: new Vec2(0, 0),
      radius: 40.5,
      influenceRadius: 1,
      mass: 870,
      color: "#fff",
      glowColor: "#fff",
      type: "G",
      powerMultiplier: 1,
      burnMultiplier: 1,
      pulseSpeed: 1,
      massWell: well,
    };
    const reach = massWellReach(
      well.mass,
      well.cutoff,
      well.falloff,
      well.radiusDelta,
    );
    expect(getPlanetInfluenceRadius(planet)).toBe(reach);
    expect(planetPull({ x: 60.5, y: 0 }, 5, planet).x).toBeCloseTo(
      -870000 / 47 ** 2,
    );
    expect(starPull({ x: 60.5, y: 0 }, star, "linear").x).toBeCloseTo(
      -870000 / 47 ** 2,
    );
    expect(planetPull({ x: 45.5, y: 0 }, 5, planet).x).toBe(0);
    expect(starPull({ x: 40.5, y: 0 }, star, "linear").x).toBe(0);
    expect(planetPull({ x: reach, y: 0 }, 0, planet).x).toBe(0);
    expect(starPull({ x: reach, y: 0 }, star, "linear").x).toBe(0);
  });

  it("validates optional finite radius deltas", () => {
    const well = { mass, cutoff, falloff: "inverse" };
    expect(
      MassWellSchema.parse({ ...well, radiusDelta: 13.5 }).radiusDelta,
    ).toBe(13.5);
    expect(MassWellSchema.parse(well).radiusDelta).toBeUndefined();
    expect(
      MassWellSchema.safeParse({ ...well, radiusDelta: Infinity }).success,
    ).toBe(false);
  });

  it("ends the reach where the pull falls to the cut-off", () => {
    for (const falloff of FALLOFFS) {
      const reach = massWellReach(mass, cutoff, falloff);
      expect(massWellPull(reach, mass, falloff)).toBeCloseTo(cutoff, 9);
    }
  });

  it("a lower cut-off extends the reach and leaves the pull inside unchanged", () => {
    for (const falloff of FALLOFFS) {
      const reach = massWellReach(mass, cutoff, falloff);
      expect(massWellReach(mass, cutoff / 2, falloff)).toBeGreaterThan(reach);
      for (const d of [reach / 4, reach / 2, reach * 0.9])
        expect(massWellAcceleration(d, mass, cutoff / 2, falloff)).toBe(
          massWellAcceleration(d, mass, cutoff, falloff),
        );
    }
  });

  it("pulls twice as hard at every distance with twice the mass", () => {
    for (const falloff of FALLOFFS) {
      const reach = massWellReach(mass, cutoff, falloff);
      for (const d of [reach / 4, reach / 2])
        expect(massWellAcceleration(d, mass * 2, cutoff, falloff)).toBeCloseTo(
          2 * massWellAcceleration(d, mass, cutoff, falloff),
          9,
        );
    }
  });
});

it("wraps at the selected arena radius with the same inset", () => {
  expect(antipodalWrap(1300, 0, 0, 0)).toEqual({ x: -1190, y: 0 });
  expect(antipodalWrap(1300, 0, 0, 0, CURRENT_ARENA_RADIUS)).toBeNull();
  expect(antipodalWrap(1601, 0, 0, 0, CURRENT_ARENA_RADIUS)).toEqual({
    x: -1590,
    y: 0,
  });
});

describe("surface bounce", () => {
  it("places the ship on the surface and reflects its velocity, losing speed", () => {
    const ship = { pos: new Vec2(-30, 0), vel: new Vec2(100, 20) };
    const speed = bounceOffSurface(ship, { x: 0, y: 0 }, 50);
    expect(speed).toBeCloseTo(Math.hypot(100, 20), 9);
    expect(Math.hypot(ship.pos.x, ship.pos.y)).toBeCloseTo(50, 9);
    // The surface normal is the x axis here: the normal component reverses,
    // and the whole velocity keeps one share of its speed below 1.
    const restitution = ship.vel.mag() / Math.hypot(100, 20);
    expect(restitution).toBeGreaterThan(0);
    expect(restitution).toBeLessThan(1);
    expect(ship.vel.x).toBeCloseTo(-100 * restitution, 9);
    expect(ship.vel.y).toBeCloseTo(20 * restitution, 9);
  });
});
