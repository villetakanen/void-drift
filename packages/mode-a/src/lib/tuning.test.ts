import {
  initializePlanets,
  massWellReach,
  SURVIVAL_CONFIG,
  YELLOW_FAMILY_RADIUS,
} from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { createStar } from "./game-loop";
import { type GravityTuning, GravityTuningSchema } from "./schemas/gravity";
import {
  applyGravityTuning,
  planetMass,
  Simulation,
  setStarMassWell,
  stockSettings,
  tunedMassWell,
} from "./simulation";
import { GRAVITY_TUNING } from "./tuning";
import { applyYellowFamilyProfile } from "./yellow-star-family";

// Contract: docs/specs/game/world/gravity-field, "Tuning values".
function bodies(tuning: GravityTuning) {
  const star = createStar("G", 960, 540);
  const planets = initializePlanets(960, 540);
  applyGravityTuning(star, planets, tuning, true);
  return { star, planets };
}

describe("gravity tuning", () => {
  it("is what the simulation flies", () => {
    const sim = Array.from(
      { length: 20 },
      (_, i) => new Simulation({ ...stockSettings(), seed: i + 1 }),
    ).find((candidate) => candidate.star.type === "G");
    if (!sim) throw new Error("Yellow star missing");
    const tuned = bodies(GRAVITY_TUNING);
    applyYellowFamilyProfile(tuned.star, sim.star.radius, GRAVITY_TUNING);
    expect(sim.star.massWell).toEqual(tuned.star.massWell);
    expect(sim.star.influenceRadius).toBe(tuned.star.influenceRadius);
    for (const p of sim.planets) {
      expect(p.massWell).toMatchObject(
        tunedMassWell(planetMass(p.id, GRAVITY_TUNING, p.radius)),
      );
      expect(p.massWell?.radiusDelta).toBeCloseTo(p.radius / 3);
    }
  });

  it("retunes translated wells and their reaches without losing geometry", () => {
    const sim = new Simulation({ ...stockSettings(), mode: "practice" });
    const starDelta = sim.star.massWell?.radiusDelta;
    applyGravityTuning(sim.star, sim.planets, {
      ...GRAVITY_TUNING,
      planetMass: {
        ...GRAVITY_TUNING.planetMass,
        ...GRAVITY_TUNING.practicePlanetMass,
      },
    });
    expect(sim.star.massWell?.radiusDelta).toBe(starDelta);
    for (const planet of sim.planets) {
      expect(planet.massWell?.radiusDelta).toBeCloseTo(planet.radius / 3);
    }
    const well = { ...tunedMassWell(1000), radiusDelta: 42 };
    setStarMassWell(sim.star, well);
    expect(sim.star.influenceRadius).toBe(
      massWellReach(well.mass, well.cutoff, well.falloff, 42),
    );
    expect(YELLOW_FAMILY_RADIUS.reference).toBe(166.301775147929);
  });

  it("retunes legacy stock bodies using the seasonal reference profile", () => {
    const { planets } = bodies(GRAVITY_TUNING);
    expect(
      planets.find((p) => p.id === "moon")?.massWell?.radiusDelta,
    ).toBeUndefined();
  });

  it("refuses a planet without a configured mass", () => {
    const { [SURVIVAL_CONFIG.PLANETS[0].id]: _, ...missing } =
      GRAVITY_TUNING.planetMass;
    expect(() => bodies({ ...GRAVITY_TUNING, planetMass: missing })).toThrow();
  });

  const planetId = SURVIVAL_CONFIG.PLANETS[0].id;
  it.each([
    ["falloff", { falloff: "inverse" as const }],
    ["cutoff", { cutoff: GRAVITY_TUNING.cutoff * 2 }],
    ["sunMass", { sunMass: GRAVITY_TUNING.sunMass * 2 }],
    [
      "mercurial.referenceMass",
      {
        mercurial: {
          ...GRAVITY_TUNING.mercurial,
          referenceMass: GRAVITY_TUNING.mercurial.referenceMass * 2,
        },
      },
    ],
    [
      "mercurial.coreFraction",
      { mercurial: { ...GRAVITY_TUNING.mercurial, coreFraction: 0.5 } },
    ],
    [
      "planetMass",
      {
        planetMass: {
          ...GRAVITY_TUNING.planetMass,
          [planetId]: GRAVITY_TUNING.planetMass[planetId] * 2,
        },
      },
    ],
  ])("changing %s changes the bodies", (_, change) => {
    const stock = bodies(GRAVITY_TUNING);
    const changed = bodies(
      GravityTuningSchema.parse({ ...GRAVITY_TUNING, ...change }),
    );
    expect(changed).not.toEqual(stock);
  });
});
