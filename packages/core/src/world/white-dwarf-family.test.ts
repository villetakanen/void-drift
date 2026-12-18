import { describe, expect, it } from "vitest";
import {
  massWellAcceleration,
  massWellPull,
  massWellReach,
  type Star,
} from "../lib/physics/Physics";
import { EnergyFieldSchema, SunTypeSchema } from "../lib/schemas/sun";
import { solarCollectionRate, solarDamageRate } from "../lib/solar";
import { GravityTuningSchema } from "./gravity";
import { applyWhiteDwarfProfile } from "./white-dwarf-family";

const tuning = GravityTuningSchema.parse({
  falloff: "inverse-square",
  cutoff: 50,
  sunMass: 5250,
  mercurial: { referenceRadius: 27, referenceMass: 870, coreFraction: 0.75 },
  habitable: { referenceRadius: 40, referenceMass: 1000, coreFraction: 0.5 },
  planetMass: {},
});

describe("white dwarf family", () => {
  it.each([
    [0, "DA7", 32, 159.7, 3150, 7500, 200, 150, 5.5, 7.5, 1.5],
    [0.55, "DA2", 20, 123.3, 5350, 25000, 220, 185, 9, 12, 2.6],
    [1, "DA1", 12, 99, 7100, 45000, 240, 220, 11, 15, 3.5],
  ])(
    "prepares anchor %s",
    (t, denomination, ref, radius, mass, temperature, chargeDepth, hazardDepth, safe, peak, exposure) => {
      const star = { name: "Sirius B" } as Star;
      applyWhiteDwarfProfile(star, t, tuning);
      expect(SunTypeSchema.parse(star.type)).toBe("D");
      expect(star).toMatchObject({
        name: "Sirius B",
        denomination,
        appearance: "white-dwarf",
        radius,
        mass,
        temperature,
      });
      const c = radius + chargeDepth;
      const h = radius + hazardDepth;
      expect(solarCollectionRate(c + 0.001, star)).toBe(0);
      expect(solarCollectionRate(c, star)).toBeCloseTo(safe * 0.1);
      expect(solarCollectionRate((c + h) / 2, star)).toBeCloseTo(safe * 0.55);
      expect(solarCollectionRate(h, star)).toBeCloseTo(safe);
      expect(solarDamageRate(h, star)).toBe(0);
      expect(solarCollectionRate((h + radius) / 2, star)).toBeCloseTo(
        (safe + peak) / 2,
      );
      expect(solarDamageRate((h + radius) / 2, star)).toBeCloseTo(exposure / 2);
      expect(solarCollectionRate(radius, star)).toBeCloseTo(peak);
      expect(solarDamageRate(radius, star)).toBeCloseTo(exposure);
      const extended =
        ref + 1.4 * (massWellReach(mass, tuning.cutoff, tuning.falloff) - ref);
      expect(star.influenceRadius).toBeCloseTo(extended + radius - ref);
      expect(star.massWell?.cutoff).toBeCloseTo(
        massWellPull(extended, mass, tuning.falloff),
      );
      const well = star.massWell;
      if (!well) throw new Error("Missing white dwarf well");
      expect(
        massWellAcceleration(
          radius + 10,
          mass,
          well.cutoff,
          well.falloff,
          well.radiusDelta,
        ),
      ).toBeCloseTo(massWellPull(ref + 10, mass, well.falloff));
    },
  );
  it("interpolates and rejects invalid profile inputs and knots", () => {
    const star = {} as Star;
    applyWhiteDwarfProfile(star, 0.275, tuning);
    expect(star.radius).toBeCloseTo((159.7 + 123.3) / 2);
    expect(star.temperature).toBe(16250);
    expect(() => applyWhiteDwarfProfile(star, -0.01, tuning)).toThrow();
    expect(() => applyWhiteDwarfProfile(star, Number.NaN, tuning)).toThrow();
    expect(
      EnergyFieldSchema.safeParse({
        reach: 10,
        shoulder: 2,
        peak: 1,
        outerFraction: 0.1,
        midpoint: { distance: 11, fraction: 0.5 },
      }).success,
    ).toBe(false);
  });
});
