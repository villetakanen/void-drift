import {
  massWellPull,
  massWellReach,
  YELLOW_FAMILY_RADIUS,
} from "@void-drift/core";
import { GRAVITY_TUNING } from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import {
  createDebrisBelt,
  D_RADIUS_MAX,
  D_RADIUS_MIN,
  G7_REFERENCE,
  SIRIUS_B_T,
  WHITE_DWARF_PRESETS,
  whiteDwarfProfile,
} from "./white-dwarf-profile";

describe("white-dwarf-profile", () => {
  it("matches exact inverted mass-radius anchors on the 99–159.7 u reference at DA7, Sirius B, and DA1", () => {
    const da7 = whiteDwarfProfile(0);
    const siriusB = whiteDwarfProfile(SIRIUS_B_T);
    const da1 = whiteDwarfProfile(1);

    expect(D_RADIUS_MIN).toBe(99);
    expect(D_RADIUS_MAX).toBeCloseTo((99 * 100) / 62, 8);

    expect(da7.denomination).toBe("DA7");
    expect(da7.referenceRadius).toBeCloseTo(32, 6);
    expect(da7.radius).toBeCloseTo(D_RADIUS_MAX, 6);
    expect(da7.radiusDelta).toBeCloseTo(D_RADIUS_MAX - 32, 6);
    expect(da7.mass).toBeCloseTo(3600, 6);

    const expectedSiriusRadius =
      D_RADIUS_MIN + ((20 - 12) / (32 - 12)) * (D_RADIUS_MAX - D_RADIUS_MIN);
    expect(siriusB.denomination).toBe("DA2");
    expect(siriusB.label).toBe("DA2 · Sirius B");
    expect(siriusB.referenceRadius).toBeCloseTo(20, 6);
    expect(siriusB.radius).toBeCloseTo(expectedSiriusRadius, 6);
    expect(siriusB.radius).toBeCloseTo(123.27, 2);
    expect(siriusB.radiusDelta).toBeCloseTo(expectedSiriusRadius - 20, 6);
    expect(siriusB.mass).toBeCloseTo(5600, 6);

    expect(da1.denomination).toBe("DA1");
    expect(da1.referenceRadius).toBeCloseTo(12, 6);
    expect(da1.radius).toBeCloseTo(D_RADIUS_MIN, 6);
    expect(da1.radiusDelta).toBeCloseTo(D_RADIUS_MIN - 12, 6);
    expect(da1.mass).toBeCloseTo(8800, 6);
  });

  it("decreases radius and increases mass monotonically across [0, 1]", () => {
    let prev = whiteDwarfProfile(0);
    for (let step = 1; step <= 20; step++) {
      const next = whiteDwarfProfile(step / 20);
      expect(next.radius).toBeLessThan(prev.radius);
      expect(next.referenceRadius).toBeLessThan(prev.referenceRadius);
      expect(next.mass).toBeGreaterThan(prev.mass);
      expect(next.gravityReach).toBeGreaterThan(prev.gravityReach);
      expect(next.surfacePull).toBeGreaterThan(prev.surfacePull);
      prev = next;
    }
  });

  it("computes altitude-translated reaches and current-world G7 reference accurately", () => {
    const siriusB = whiteDwarfProfile(SIRIUS_B_T);
    expect(siriusB.gravityReach).toBeCloseTo(
      massWellReach(
        5600,
        GRAVITY_TUNING.cutoff,
        GRAVITY_TUNING.falloff,
        siriusB.radiusDelta,
      ),
      8,
    );
    expect(siriusB.hazardReach).toBeCloseTo(
      120 + 90 * SIRIUS_B_T + siriusB.radiusDelta,
      8,
    );
    expect(siriusB.collectionReach).toBeCloseTo(
      240 - 60 * SIRIUS_B_T + siriusB.radiusDelta,
      8,
    );
    expect(siriusB.surfacePull).toBeCloseTo(
      massWellPull(20, 5600, GRAVITY_TUNING.falloff),
      8,
    );

    const g7Delta = YELLOW_FAMILY_RADIUS.reference - 70;
    expect(G7_REFERENCE.denomination).toBe("G7");
    expect(G7_REFERENCE.radius).toBeCloseTo(YELLOW_FAMILY_RADIUS.reference, 8);
    expect(G7_REFERENCE.radius).toBeCloseTo(166.3, 1);
    expect(G7_REFERENCE.referenceRadius).toBeCloseTo(70, 8);
    expect(G7_REFERENCE.radiusDelta).toBeCloseTo(g7Delta, 8);
    expect(G7_REFERENCE.mass).toBe(GRAVITY_TUNING.sunMass);
    expect(G7_REFERENCE.gravityReach).toBeCloseTo(522.0, 1);
    expect(G7_REFERENCE.hazardReach).toBeCloseTo(100 + g7Delta, 8);
    expect(G7_REFERENCE.hazardReach).toBeCloseTo(196.3, 1);
    expect(G7_REFERENCE.collectionReach).toBeCloseTo(420.3, 1);
    expect(G7_REFERENCE.surfacePull).toBeCloseTo(
      massWellPull(70, GRAVITY_TUNING.sunMass, GRAVITY_TUNING.falloff),
      8,
    );
  });

  it("reverses hazard vs collection margin at the hot extreme", () => {
    const cool = whiteDwarfProfile(0);
    const extreme = whiteDwarfProfile(1);

    expect(cool.collectionReach).toBeGreaterThan(cool.hazardReach);
    expect(extreme.hazardReach).toBeGreaterThan(extreme.collectionReach);
  });

  it("exports the three named presets and clamps out-of-range inputs", () => {
    expect(WHITE_DWARF_PRESETS.map((p) => p.t)).toEqual([0, SIRIUS_B_T, 1]);
    expect(whiteDwarfProfile(-0.5).radius).toBeCloseTo(
      whiteDwarfProfile(0).radius,
      8,
    );
    expect(whiteDwarfProfile(2).mass).toBeCloseTo(whiteDwarfProfile(1).mass, 8);
  });
});

describe("createDebrisBelt", () => {
  it("generates expected deterministic shard counts for off, sparse, and dense", () => {
    expect(createDebrisBelt("off", 123.3)).toEqual([]);

    const sparseA = createDebrisBelt("sparse", 123.3);
    const sparseB = createDebrisBelt("sparse", 123.3);
    expect(sparseA).toHaveLength(26);
    expect(sparseA).toEqual(sparseB);

    const dense = createDebrisBelt("dense", 123.3);
    expect(dense).toHaveLength(64);
  });

  it("keeps shards outside the star surface with Keplerian omega ∝ r^-1.5 and 5-7 vertices", () => {
    const starRadius = 159.7;
    const minOrbit = starRadius + 28;
    const maxOrbit = starRadius + 150;
    const shards = createDebrisBelt("dense", starRadius);

    for (const shard of shards) {
      expect(shard.orbitRadius).toBeGreaterThanOrEqual(minOrbit);
      expect(shard.orbitRadius).toBeLessThanOrEqual(maxOrbit);
      expect(shard.radius).toBeGreaterThanOrEqual(3.0);
      expect(shard.radius).toBeLessThanOrEqual(8.5);
      expect(shard.vertices.length).toBeGreaterThanOrEqual(5);
      expect(shard.vertices.length).toBeLessThanOrEqual(7);
      expect(shard.omega).toBeCloseTo(650 * shard.orbitRadius ** -1.5, 8);
    }

    const sorted = [...shards].sort((a, b) => a.orbitRadius - b.orbitRadius);
    const inner = sorted[0];
    const outer = sorted[sorted.length - 1];
    expect(inner.omega).toBeGreaterThan(outer.omega);
    const ratio = inner.omega / outer.omega;
    const expectedRatio = (outer.orbitRadius / inner.orbitRadius) ** 1.5;
    expect(ratio).toBeCloseTo(expectedRatio, 6);
  });
});
