import { CURRENT_ARENA_RADIUS, YELLOW_FAMILY_RADIUS } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { createStar } from "./game-loop";
import {
  HABITABLE_RADIUS,
  habitableMass,
  habitableOrbit,
} from "./habitable-world";
import { generateSolarSystem } from "./solar-system";
import { GRAVITY_TUNING } from "./tuning";
import { applyYellowFamilyProfile } from "./yellow-star-family";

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
        const orbit = habitableOrbit(star, radius, 10);
        expect(orbit - radius - 10).toBeGreaterThanOrEqual(
          (star.collectionField?.reach ?? Infinity) + 1 - 1e-9,
        );
        expect(orbit + radius + 10).toBeLessThan(CURRENT_ARENA_RADIUS);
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
      reach: CURRENT_ARENA_RADIUS,
      shoulder: 1,
      peak: 1,
      outerFraction: 0,
    };
    expect(() =>
      habitableOrbit(impossible, HABITABLE_RADIUS.reference, 10),
    ).toThrow();
  });

  it("reproduces independent Habitable slots and all surface combinations", () => {
    const combinations = new Set<string>();
    let repeated = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      const system = generateSolarSystem({ seed });
      expect(system).toEqual(generateSolarSystem({ seed }));
      const worlds = system.planets.filter((p) => p.type === "habitable");
      for (const world of worlds) {
        const extent = world.radius + (world.atmosphere?.depth ?? NaN);
        expect(world.radius).toBeGreaterThanOrEqual(HABITABLE_RADIUS.min);
        expect(world.radius).toBeLessThan(HABITABLE_RADIUS.max);
        expect(world.mass).toBe(habitableMass(world.radius));
        expect(world.massWell?.mass).toBe(world.mass);
        expect(world.orbitRadius - extent).toBeGreaterThanOrEqual(
          (system.star.collectionField?.reach ?? Infinity) + 1 - 1e-9,
        );
        expect(world.orbitRadius + extent).toBeLessThan(CURRENT_ARENA_RADIUS);
        combinations.add(
          `${world.habitable?.ground}/${world.habitable?.clouds}`,
        );
      }
      if (worlds.length === 2) {
        repeated++;
        expect(worlds[0].radius).not.toBe(worlds[1].radius);
      }
    }
    expect(combinations.size).toBe(6);
    expect(repeated).toBeGreaterThan(0);
  });
});
