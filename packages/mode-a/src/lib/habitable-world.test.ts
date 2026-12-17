import { CAMERA_ARENA_RADIUS } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { createStar } from "./game-loop";
import {
  HABITABLE_RADIUS,
  habitableAppearance,
  habitableMass,
  habitableOrbit,
  habitableRadius,
} from "./habitable-world";
import { generateSolarSystem } from "./solar-system";
import { GRAVITY_TUNING } from "./tuning";
import {
  applyYellowFamilyProfile,
  YELLOW_FAMILY_RADIUS,
} from "./yellow-star-family";

describe("Habitable generated worlds", () => {
  it("keeps the complete atmosphere safe at Sun/radius endpoints", () => {
    for (const radius of [
      HABITABLE_RADIUS.min,
      HABITABLE_RADIUS.reference,
      HABITABLE_RADIUS.max,
    ]) {
      for (const sunRadius of [
        YELLOW_FAMILY_RADIUS.min,
        YELLOW_FAMILY_RADIUS.reference,
        YELLOW_FAMILY_RADIUS.max,
      ]) {
        const star = createStar("G", 0, 0);
        applyYellowFamilyProfile(star, sunRadius, GRAVITY_TUNING);
        const orbit = habitableOrbit(star, radius, 22);
        expect(orbit - radius - 22).toBeGreaterThanOrEqual(
          (star.collectionField?.reach ?? Infinity) + 1 - 1e-9,
        );
        expect(orbit + radius + 22).toBeLessThan(CAMERA_ARENA_RADIUS);
      }
    }
    for (const radius of [
      0,
      NaN,
      Infinity,
      HABITABLE_RADIUS.min - 0.01,
      HABITABLE_RADIUS.max + 0.01,
    ])
      expect(() => habitableMass(radius)).toThrow();
    const impossible = createStar("G", 0, 0);
    impossible.collectionField = {
      reach: CAMERA_ARENA_RADIUS,
      shoulder: 1,
      peak: 1,
      outerFraction: 0,
    };
    expect(() =>
      habitableOrbit(impossible, HABITABLE_RADIUS.reference, 22),
    ).toThrow();
  });

  it("reproduces all six combinations, the three-planet layout and collision/energy clearance across seeded systems", () => {
    const combinations = new Set<string>(),
      ordinals = new Set<number>();
    for (let seed = 1; seed <= 1000; seed++) {
      const system = generateSolarSystem({ seed });
      const worlds = system.planets.filter((p) => p.id === "habitable");
      expect(worlds).toHaveLength(1);
      const world = worlds[0],
        extent = world.radius + (world.atmosphere?.depth ?? NaN);
      expect(world.radius).toBe(habitableRadius(seed));
      expect(world.habitable).toEqual(habitableAppearance(seed));
      expect(world.mass).toBe(habitableMass(world.radius));
      expect(world.massWell?.mass).toBe(world.mass);
      const moon = system.planets.find((p) => p.id === "moon");
      const outer = system.planets.find((p) => p.id === "outer-mercurial");
      if (!moon || !outer) throw new Error("Missing mercurial planets");
      expect(moon.systemPosition).toBe(1);
      expect(world.systemPosition).toBe(2);
      expect(outer.systemPosition).toBe(3);
      expect(world.orbitRadius - extent).toBeGreaterThanOrEqual(
        (system.star.collectionField?.reach ?? Infinity) + 1 - 1e-9,
      );
      expect(world.orbitRadius + extent).toBeLessThan(CAMERA_ARENA_RADIUS);
      expect(outer.orbitRadius + outer.radius).toBeLessThan(
        CAMERA_ARENA_RADIUS,
      );
      expect(
        world.orbitRadius - extent - (moon.orbitRadius + moon.radius),
      ).toBeCloseTo(330.1 * 2.5, 9);
      expect(
        outer.orbitRadius - outer.radius - (world.orbitRadius + extent),
      ).toBeCloseTo(292.76 * 2.5, 9);
      expect(system.planets.some((p) => p.id === "gas")).toBe(false);
      for (const p of system.planets.filter((p) => p.id === "rock"))
        expect(p.orbitRadius - world.orbitRadius).toBeGreaterThan(
          extent + p.radius + 1,
        );
      combinations.add(`${world.habitable?.ground}/${world.habitable?.clouds}`);
      ordinals.add(world.systemPosition ?? 0);
    }
    expect(combinations.size).toBe(6);
    expect([...ordinals]).toEqual([2]);
  });
});
