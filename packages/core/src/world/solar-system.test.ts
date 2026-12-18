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
      generateSolarSystem({ seed: 1, starSelection: "invalid" }, config),
    ).toThrow();
    expect(() =>
      generateSolarSystem({ seed: 1, extra: true }, config),
    ).toThrow();
    expect(() =>
      generateSolarSystem({ seed: 1 }, { ...config, arenaRadius: 10 }),
    ).toThrow();
    expect(() =>
      generateSolarSystem({ seed: 1 }, { ...config, arenaRadius: 700 }),
    ).toThrow();
  });
});

describe("generated roster invariants", () => {
  it("retains the would-be yellow outer roster for drawn and stamped dwarfs", () => {
    const families = { G: 0, D: 0 };
    const dwarfRadii = new Set<number>();
    const outerCounts = new Set<number>();
    for (let seed = 1; seed <= 1000; seed++) {
      const yellow = generateSolarSystem(
        { seed, starSelection: "yellow" },
        config,
      );
      const dwarf = generateSolarSystem(
        { seed, starSelection: "sirius-b" },
        config,
      );
      const drawn = generateSolarSystem({ seed }, config);
      expect(dwarf.star.type).toBe("D");
      expect(dwarf.star.name).toBe("Sirius B");
      expect(dwarf.star.denomination).toBe("DA2");
      const collection = yellow.star.collectionField;
      if (!collection)
        throw new Error("Yellow star requires a collection field");
      const outside = yellow.planets.filter(
        (p) => p.orbitRadius > collection.reach,
      );
      outerCounts.add(outside.length);
      expect(
        dwarf.planets.map((p) => [p.id, p.type, p.radius, p.habitable]),
      ).toEqual(outside.map((p) => [p.id, p.type, p.radius, p.habitable]));
      expect(dwarf.planets.map((p) => p.systemPosition)).toEqual(
        outside.map((_, index) => index + 1),
      );
      expect(["G", "D"]).toContain(drawn.star.type);
      if (drawn.star.type === "D") {
        families.D++;
        dwarfRadii.add(drawn.star.radius);
        expect(
          drawn.planets.map((p) => [p.id, p.type, p.radius, p.habitable]),
        ).toEqual(outside.map((p) => [p.id, p.type, p.radius, p.habitable]));
      } else {
        families.G++;
        expect(drawn).toEqual(yellow);
      }
    }
    expect(outerCounts).toEqual(new Set([1, 2]));
    expect(families.G).toBeGreaterThan(400);
    expect(families.D).toBeGreaterThan(400);
    expect(dwarfRadii.size).toBeGreaterThan(400);
  });
  it("samples all six layouts within the specified orbital constraints", () => {
    const layouts = new Set<string>();
    const innerSamples = new Set<number>();
    const outsideSamples = new Set<number>();
    let repeatedMercurials = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      const { star, planets } = generateSolarSystem(
        { seed, centerX: -50, centerY: 73, starSelection: "yellow" },
        config,
      );
      assert.isDefined(star.damageField);
      assert.isDefined(star.collectionField);
      expect(planets).toHaveLength(3);
      const sorted = [...planets].sort((a, b) => a.orbitRadius - b.orbitRadius);
      expect(sorted.map((p) => p.systemPosition)).toEqual([1, 2, 3]);
      const chargingReach = star.collectionField.reach;
      const inner = sorted.filter((p) => p.orbitRadius < chargingReach);
      const outside = sorted.slice(inner.length);
      expect([1, 2]).toContain(inner.length);
      layouts.add(
        `${inner.length}:${outside.map((p) => (p.type === "habitable" ? "H" : "M")).join("")}`,
      );
      const reach = (p: (typeof planets)[number]) => {
        assert.isDefined(p.massWell);
        return massWellReach(
          p.massWell.mass,
          p.massWell.cutoff,
          p.massWell.falloff,
          p.massWell.radiusDelta,
        );
      };
      const envelope = (p: (typeof planets)[number]) =>
        p.radius + (p.atmosphere?.depth ?? 0);
      for (const p of sorted) {
        expect(p.orbitCenter).toMatchObject({ x: -50, y: 73 });
        expect(p.pos.clone().sub(p.orbitCenter).mag()).toBeCloseTo(
          p.orbitRadius,
        );
        expect(p.orbitRadius + Math.max(reach(p), envelope(p))).toBeLessThan(
          1600,
        );
        expect(p.orbitSpeed * p.orbitRadius).toBeCloseTo(
          p.type === "habitable" ? (4 * 29.78) / 47.4 : 4,
        );
        if (p.type !== "habitable") {
          expect(p.mass).toBe(mercurialMass(p.radius, gravity.mercurial));
          expect(p.massWell?.mass).toBe(p.mass);
        }
      }
      expect(inner[0].radius).toBe(mercurialRadius(seed));
      innerSamples.add(inner[0].orbitRadius);
      for (const p of inner) {
        expect(p.orbitRadius - p.radius).toBeGreaterThanOrEqual(
          star.damageField.reach + 1 - 1e-9,
        );
        expect(p.orbitRadius + p.radius + 1).toBeLessThanOrEqual(
          star.collectionField.reach + 1e-9,
        );
      }
      if (inner.length === 2) {
        expect(inner[1].radius).toBe(mercurialRadius(seed ^ 0x4f1bbcdc));
        const separation = inner[1].orbitRadius - inner[0].orbitRadius;
        expect(separation + 1e-9).toBeGreaterThanOrEqual(
          Math.max(
            inner[0].radius + reach(inner[1]),
            inner[1].radius + reach(inner[0]),
          ) + 1,
        );
        expect(separation).toBeLessThan(reach(inner[0]) + reach(inner[1]));
        for (const p of inner)
          expect(p.orbitRadius + reach(p)).toBeLessThanOrEqual(
            star.influenceRadius + 1e-9,
          );
      }
      for (const p of outside) {
        expect(p.orbitRadius).toBeGreaterThanOrEqual((258 * 149.6) / 57.9);
        expect(p.orbitRadius - envelope(p)).toBeGreaterThanOrEqual(
          star.collectionField.reach + 1 - 1e-9,
        );
        outsideSamples.add(p.orbitRadius);
        for (const q of inner)
          expect(p.orbitRadius - q.orbitRadius).toBeGreaterThan(
            envelope(p) + envelope(q) + 1,
          );
      }
      if (outside.length === 2) {
        const [a, b] = outside;
        expect(b.orbitRadius - a.orbitRadius + 1e-9).toBeGreaterThanOrEqual(
          Math.max(envelope(a) + reach(b), envelope(b) + reach(a)) + 1,
        );
        if (a.type !== "habitable" && b.type !== "habitable") {
          repeatedMercurials++;
          expect(a.radius).not.toBe(b.radius);
        }
      }
    }
    expect([...layouts].sort()).toEqual([
      "1:HH",
      "1:HM",
      "1:MH",
      "1:MM",
      "2:H",
      "2:M",
    ]);
    expect(repeatedMercurials).toBeGreaterThan(0);
    expect(innerSamples.size).toBeGreaterThan(100);
    expect(outsideSamples.size).toBeGreaterThan(100);
  });
  it("retains the seasonal roster and radius streams", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { star, planets } = generateSolarSystem({ seed }, config, true);
      const inner = planets.find((p) => p.id === "moon");
      const outer = planets.find((p) => p.id === "outer-mercurial");
      const habitable = planets.find((p) => p.id === "habitable");
      assert.isDefined(inner);
      assert.isDefined(outer);
      assert.isDefined(habitable);
      expect(inner.radius).toBe(mercurialRadius(seed, true));
      expect(outer.radius).toBe(mercurialRadius(seed ^ 0x4f1bbcdc, true));
      expect(star.massWell?.cutoff).toBe(gravity.cutoff);
      expect(star.massWell?.radiusDelta).toBeUndefined();
      expect(inner.massWell?.radiusDelta).toBeUndefined();
      expect(outer.massWell?.radiusDelta).toBeUndefined();
      expect(habitable.massWell?.radiusDelta).toBeUndefined();
    }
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
