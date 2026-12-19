import {
  solarCollectionRate,
  solarDamageRate,
  YELLOW_FAMILY_RADIUS,
} from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { createStar } from "./game-loop";
import { GRAVITY_TUNING } from "./tuning";
import { applyYellowFamilyProfile } from "./yellow-star-family";

describe("yellow-family fields", () => {
  it("uses independent collection and danger reaches outside the legacy Sun", () => {
    const star = createStar("G", 0, 0);
    applyYellowFamilyProfile(star, YELLOW_FAMILY_RADIUS.max, GRAVITY_TUNING);

    expect(solarCollectionRate(500, star)).toBeGreaterThan(0);
    expect(star.influenceRadius).toBeGreaterThan(
      star.collectionField?.reach ?? 0,
    );
    expect(solarDamageRate(star.radius + 10, star)).toBeGreaterThan(0);
  });
});
