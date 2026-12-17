import { describe, expect, it } from "vitest";
import {
  massWellPull,
  massWellReach,
  type Planet,
  type Star,
} from "../lib/physics/Physics";
import { solarCollectionRate, solarDamageRate } from "../lib/solar";
import { GravityTuningSchema } from "./gravity";
import {
  applyHabitableGravity,
  HABITABLE_RADIUS,
  habitableMass,
  habitableOrbit,
  habitableRadius,
} from "./habitable-world";
import { applyMercurialGravity, mercurialMass } from "./mercurial-rock";
import {
  applyYellowFamilyProfile,
  YELLOW_FAMILY_RADIUS,
  yellowFamilyNumber,
  yellowFamilyRadius,
} from "./yellow-star-family";

const tuning = GravityTuningSchema.parse({
  falloff: "inverse-square",
  cutoff: 50,
  sunMass: 5250,
  mercurial: { referenceRadius: 27, referenceMass: 870, coreFraction: 0.75 },
  habitable: {
    referenceRadius: HABITABLE_RADIUS.reference / 1.5,
    referenceMass: 1000,
    coreFraction: 0.5,
  },
  planetMass: {},
});

describe("shared world profiles", () => {
  it("translates G7 fields and retains the seasonal reference", () => {
    const star = {} as Star;
    applyYellowFamilyProfile(star, YELLOW_FAMILY_RADIUS.reference, tuning);
    const delta = YELLOW_FAMILY_RADIUS.reference - 70;
    expect(star.mass).toBeCloseTo(5250);
    expect(star.denomination).toBe("G7");
    expect(star.damageField?.reach).toBeCloseTo(100 + delta);
    expect(star.collectionField?.shoulder).toBeCloseTo(55 + delta);
    const baseReach = massWellReach(5250, 50, "inverse-square");
    const extendedReach = 70 + 1.4 * (baseReach - 70);
    expect(star.influenceRadius).toBeCloseTo(extendedReach + delta, 9);
    expect(star.massWell?.cutoff).toBeCloseTo(
      massWellPull(extendedReach, 5250, "inverse-square"),
      9,
    );
    const current = star;
    const seasonal = {} as Star;
    applyYellowFamilyProfile(seasonal, 70, tuning, true);
    for (const distance of [55, 75, 100, baseReach, baseReach + 1]) {
      expect(solarCollectionRate(distance + delta, current)).toBeCloseTo(
        solarCollectionRate(distance, seasonal),
        9,
      );
      expect(solarDamageRate(distance + delta, current)).toBeCloseTo(
        solarDamageRate(distance, seasonal),
        9,
      );
    }
    expect(seasonal.influenceRadius).toBeCloseTo(baseReach, 9);
    expect(seasonal.massWell?.cutoff).toBe(50);
    expect(star.massWell?.radiusDelta).toBeCloseTo(delta);
    applyYellowFamilyProfile(star, 70, tuning, true);
    expect(star.damageField?.reach).toBe(100);
    expect(star.massWell?.radiusDelta).toBeUndefined();
    for (const seed of [1, 42, 999])
      expect(yellowFamilyNumber(yellowFamilyRadius(seed))).toBe(
        yellowFamilyNumber(yellowFamilyRadius(seed, true), true),
      );
  });
  it("preserves planet mass and translates wells", () => {
    for (const radius of [24, 40.5, 54]) {
      expect(mercurialMass(radius, tuning.mercurial)).toBeCloseTo(
        mercurialMass(radius / 1.5, tuning.mercurial, true),
      );
    }
    expect(mercurialMass(40.5, tuning.mercurial)).toBe(870);
    expect(() => mercurialMass(23.9, tuning.mercurial)).toThrow();
    const planet = { radius: 40.5 } as Planet;
    applyMercurialGravity(planet, tuning);
    expect(planet.massWell?.radiusDelta).toBe(13.5);
    planet.radius = HABITABLE_RADIUS.reference;
    applyHabitableGravity(planet, tuning);
    expect(planet.mass).toBeCloseTo(
      habitableMass(planet.radius / 1.5, tuning.habitable, true),
    );
    expect(planet.massWell?.radiusDelta).toBeCloseTo(planet.radius / 3);
    expect(habitableRadius(42)).toBeCloseTo(habitableRadius(42, true) * 1.5);
  });
  it("uses the supplied arena boundary for placement", () => {
    const star = { collectionField: { reach: 324 } } as Star;
    const orbit = habitableOrbit(
      star,
      HABITABLE_RADIUS.reference,
      10,
      [],
      2000,
    );
    expect(orbit).toBeGreaterThan(324);
    expect(() =>
      habitableOrbit(star, HABITABLE_RADIUS.reference, 10, [], orbit),
    ).toThrow();
  });
});
