import {
  massWellReach,
  solarCollectionRate,
  solarDamageRate,
} from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { createStar } from "./game-loop";
import { GRAVITY_TUNING } from "./tuning";
import {
  applyYellowFamilyProfile,
  STAR_WORLD_SCALE,
  YELLOW_FAMILY_RADIUS,
  yellowFamilyNumber,
} from "./yellow-star-family";

describe("yellow-family fields", () => {
  it("uses independent collection and danger reaches outside the legacy Sun", () => {
    const star = createStar("G", 0, 0);
    applyYellowFamilyProfile(star, YELLOW_FAMILY_RADIUS.max, GRAVITY_TUNING);

    expect(yellowFamilyNumber(YELLOW_FAMILY_RADIUS.min)).toBe(4);
    expect(yellowFamilyNumber(YELLOW_FAMILY_RADIUS.reference)).toBe(7);
    expect(yellowFamilyNumber(YELLOW_FAMILY_RADIUS.max)).toBe(14);
    expect(solarCollectionRate(1500, star)).toBeGreaterThan(0);
    expect(star.influenceRadius).toBeGreaterThan(
      star.collectionField?.reach ?? 0,
    );
    expect(solarDamageRate(500, star)).toBeGreaterThan(0);
  });

  it("preserves the scaled gravity reach under inverse falloff", () => {
    const star = createStar("G", 0, 0);
    const inverseTuning = { ...GRAVITY_TUNING, falloff: "inverse" as const };
    const radius = YELLOW_FAMILY_RADIUS.max;
    const s = radius / YELLOW_FAMILY_RADIUS.reference;
    const expectedReach =
      massWellReach(
        inverseTuning.sunMass,
        inverseTuning.cutoff,
        inverseTuning.falloff,
      ) *
      s ** 1.45 *
      STAR_WORLD_SCALE;

    applyYellowFamilyProfile(star, radius, inverseTuning);

    expect(star.influenceRadius).toBeCloseTo(expectedReach, 9);
  });
});
