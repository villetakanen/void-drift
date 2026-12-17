import { assert, describe, expect, it } from "vitest";
import { massWellReach, type Star, Vec2 } from "../lib/physics/Physics";
import { initializePlanets } from "../lib/physics/planets";
import { GravityTuningSchema } from "./gravity";
import { mercurialMass } from "./mercurial-rock";
import {
  generateSolarSystem,
  mercurialOrbit,
  mercurialRadius,
  orbitsConflict,
} from "./solar-system";
import {
  applyYellowFamilyProfile,
  YELLOW_FAMILY_RADIUS,
} from "./yellow-star-family";

const gravity = GravityTuningSchema.parse({
  falloff: "inverse-square",
  cutoff: 50,
  sunMass: 5250,
  mercurial: { referenceRadius: 27, referenceMass: 870, coreFraction: 0.75 },
  habitable: {
    referenceRadius: 41.49959016393443,
    referenceMass: 3186.6710241427595,
    coreFraction: 0.7,
  },
  planetMass: { rock: 2250, gas: 3500, venus: 2844.850580940663 },
  practicePlanetMass: { cradle: 3186.6710241427595 },
});
const config = {
  gravity,
  atmosphere: { depth: 10, drag: 0.8 },
  createStar: (x: number, y: number) =>
    ({ pos: new Vec2(x, y), type: "G" }) as Star,
};

describe("shared solar system", () => {
  it("reproduces seeds and translates positions with the center", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const a = generateSolarSystem({ seed, centerX: 0, centerY: 0 }, config);
      expect(a).toEqual(
        generateSolarSystem({ seed, centerX: 0, centerY: 0 }, config),
      );
      const b = generateSolarSystem(
        { seed, centerX: 10, centerY: -20 },
        config,
      );
      for (let i = 0; i < a.planets.length; i++) {
        expect(b.planets[i].pos.x - a.planets[i].pos.x).toBeCloseTo(10);
        expect(b.planets[i].pos.y - a.planets[i].pos.y).toBeCloseTo(-20);
        const p = a.planets[i];
        expect(p.systemPosition).toBeGreaterThan(0);
        const well = p.massWell;
        assert.isDefined(well);
        expect(
          p.orbitRadius +
            massWellReach(
              well.mass,
              well.cutoff,
              well.falloff,
              well.radiusDelta,
            ),
        ).toBeLessThan(1600);
      }
    }
  });
  it("fits the extreme body radii at both stellar extremes", () => {
    for (const [actual, reference] of [
      [YELLOW_FAMILY_RADIUS.min, 36],
      [YELLOW_FAMILY_RADIUS.reference, 70],
      [YELLOW_FAMILY_RADIUS.max, 140],
    ]) {
      const star = config.createStar(0, 0);
      applyYellowFamilyProfile(star, actual, gravity);
      assert.isDefined(star.damageField);
      assert.isDefined(star.collectionField);
      for (const radius of [24, 40.5, 54]) {
        const orbit = mercurialOrbit(
          reference,
          star.damageField.reach,
          star.collectionField.reach,
          radius,
        );
        expect(orbit - radius).toBeGreaterThanOrEqual(
          star.damageField.reach + 1 - 1e-9,
        );
        expect(orbit + radius).toBeLessThanOrEqual(
          star.collectionField.reach - 1 + 1e-9,
        );
      }
    }
  });
  it("validates fields and arena and preserves seasonal radius stream", () => {
    expect(mercurialOrbit(36, 147.43, 262.65, 54)).toBeCloseTo(202.43);
    expect(() => mercurialOrbit(36, 147.43, 256, 54)).toThrow();
    expect(
      orbitsConflict(
        { orbitRadius: 100, radius: 20 },
        { orbitRadius: 151, radius: 30 },
      ),
    ).toBe(true);
    expect(mercurialRadius(42)).toBeCloseTo(mercurialRadius(42, true) * 1.5);
    expect(() => generateSolarSystem({ seed: 0 }, config)).toThrow();
    expect(() =>
      generateSolarSystem({ seed: 1 }, { ...config, arenaRadius: 10 }),
    ).toThrow();
    expect(() =>
      generateSolarSystem({ seed: 1 }, { ...config, arenaRadius: 700 }),
    ).toThrow();
  });
});

describe("generated roster invariants", () => {
  it("retains placement, field, roster and branch guarantees across current seeds", () => {
    let removed = false,
      fallback = 0,
      paired = 0;
    const radii = new Set<number>();
    for (let seed = 1; seed <= 1000; seed++) {
      const { star, planets } = generateSolarSystem(
        { seed, centerX: -50, centerY: 73 },
        config,
      );
      const inner = planets.find((p) => p.id === "moon");
      const outer = planets.find((p) => p.id === "outer-mercurial");
      const habitable = planets.find((p) => p.id === "habitable");
      assert.isDefined(inner);
      assert.isDefined(outer);
      assert.isDefined(habitable);
      assert.isDefined(star.damageField);
      assert.isDefined(star.collectionField);
      expect(planets.filter((p) => p.id === "moon")).toHaveLength(1);
      expect(planets.filter((p) => p.id === "outer-mercurial")).toHaveLength(1);
      expect(inner.radius).toBeGreaterThanOrEqual(24);
      expect(inner.radius).toBeLessThan(54);
      radii.add(inner.radius);
      expect(inner.displayName).toBeUndefined();
      for (const p of [inner, outer]) {
        expect(p.mass).toBe(mercurialMass(p.radius, gravity.mercurial));
        expect(p.massWell?.mass).toBe(p.mass);
        expect(p.orbitSpeed * p.orbitRadius).toBeCloseTo(4);
        expect(p.orbitCenter).toMatchObject({ x: -50, y: 73 });
        expect(p.pos.clone().sub(p.orbitCenter).mag()).toBeCloseTo(
          p.orbitRadius,
        );
      }
      expect(inner.orbitRadius - inner.radius).toBeGreaterThanOrEqual(
        star.damageField.reach + 1 - 1e-9,
      );
      expect(inner.orbitRadius + inner.radius + 1).toBeLessThanOrEqual(
        star.collectionField.reach + 1e-9,
      );
      const reach = (p: typeof inner) => {
        assert.isDefined(p.massWell);
        return massWellReach(
          p.massWell.mass,
          p.massWell.cutoff,
          p.massWell.falloff,
          p.massWell.radiusDelta,
        );
      };
      if (outer.orbitRadius < habitable.orbitRadius) {
        paired++;
        expect(outer.orbitRadius + outer.radius + 1).toBeLessThanOrEqual(
          star.collectionField.reach + 1e-9,
        );
        expect(outer.orbitRadius + reach(outer)).toBeLessThanOrEqual(
          star.influenceRadius + 1e-9,
        );
      } else {
        fallback++;
        expect(outer.systemPosition).toBe(3);
        expect(outer.orbitRadius).toBe(
          Math.max(...planets.map((p) => p.orbitRadius)),
        );
        expect(outer.orbitRadius - outer.radius).toBeGreaterThan(
          star.collectionField.reach,
        );
        expect(outer.orbitRadius + outer.radius).toBeLessThan(1600);
        const separation = outer.orbitRadius - habitable.orbitRadius;
        expect(reach(habitable) + reach(outer) - separation).toBeCloseTo(
          0.1 * Math.min(reach(habitable), reach(outer)),
          9,
        );
        expect(separation).toBeGreaterThan(
          habitable.radius +
            (habitable.atmosphere?.depth ?? 0) +
            outer.radius +
            1,
        );
        expect(outer.orbitAngle).toBe(habitable.orbitAngle);
        expect(
          Math.hypot(
            outer.pos.x - habitable.pos.x,
            outer.pos.y - habitable.pos.y,
          ),
        ).toBeCloseTo(separation);
      }
      const mandatory = [inner, outer, habitable];
      const stock = planets.filter((p) => !mandatory.includes(p));
      for (const p of stock) {
        expect(p.orbitRadius).toBeGreaterThan(habitable.orbitRadius);
        for (const m of mandatory)
          expect(Math.abs(p.orbitRadius - m.orbitRadius)).toBeGreaterThan(
            p.radius + m.radius + (m.atmosphere?.depth ?? 0) + 1,
          );
      }
      if (stock.length < initializePlanets(-50, 73).length - 2) removed = true;
      const outward = [...planets].sort(
        (a, b) => a.orbitRadius - b.orbitRadius,
      );
      expect(outward.map((p) => p.systemPosition)).toEqual(
        outward.map((_, i) => i + 1),
      );
      const last = outward[outward.length - 1];
      expect(last.orbitRadius + reach(last)).toBeLessThan(1600);
    }
    expect(radii.size).toBeGreaterThan(1);
    expect(removed).toBe(true);
    expect(fallback).toBeGreaterThan(0);
    expect(paired).toBeGreaterThan(0);
  });
  it("rejects invalid stock placement before replacement or pruning in both profiles", () => {
    for (const seasonal of [false, true]) {
      for (const id of ["moon", "gas", "rock"]) {
        for (const field of ["radius", "orbitRadius"] as const) {
          for (const value of [NaN, Infinity, -Infinity, 0, -1]) {
            expect(() =>
              generateSolarSystem(
                { seed: 1 },
                {
                  ...config,
                  initializePlanets: (x, y) => {
                    const planets = initializePlanets(x, y);
                    const planet = planets.find((p) => p.id === id);
                    assert.isDefined(planet);
                    planet[field] = value;
                    return planets;
                  },
                },
                seasonal,
              ),
            ).toThrow();
          }
        }
        for (const depth of [NaN, Infinity, -Infinity, -1]) {
          expect(() =>
            generateSolarSystem(
              { seed: 1 },
              {
                ...config,
                initializePlanets: (x, y) => {
                  const planets = initializePlanets(x, y);
                  const planet = planets.find((p) => p.id === id);
                  assert.isDefined(planet);
                  planet.atmosphere = { depth, drag: 0.8 };
                  return planets;
                },
              },
              seasonal,
            ),
          ).toThrow();
        }
      }
    }
  });
  it("checks field and swept-path boundaries and rejects invalid input", () => {
    expect(mercurialOrbit(70, 100, 156, 27)).toBe(128);
    expect(() => mercurialOrbit(70, 100, 155, 27)).toThrow();
    for (const value of [NaN, Infinity, 0, -1])
      expect(() => mercurialOrbit(70, value, 300, 27)).toThrow();
    expect(() =>
      generateSolarSystem({ seed: 1, centerX: Infinity }, config),
    ).toThrow();
    const moon = { orbitRadius: 200, radius: 27 };
    expect(orbitsConflict(moon, { orbitRadius: 258, radius: 30 })).toBe(true);
    expect(orbitsConflict(moon, { orbitRadius: 142, radius: 30 })).toBe(true);
    expect(orbitsConflict(moon, { orbitRadius: 258.001, radius: 30 })).toBe(
      false,
    );
  });
});
