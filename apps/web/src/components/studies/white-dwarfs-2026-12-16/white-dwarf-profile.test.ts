import { massWellReach } from "@void-drift/core";
import { GRAVITY_TUNING } from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import {
  createDebrisBelt,
  G7_REFERENCE,
  SIRIUS_B_T,
  WHITE_DWARF_PRESETS,
  whiteDwarfProfile,
} from "./white-dwarf-profile";

describe("white-dwarf-profile", () => {
  it("matches exact inverted mass-radius anchors at DA7, Sirius B, and DA1", () => {
    const da7 = whiteDwarfProfile(0);
    const siriusB = whiteDwarfProfile(SIRIUS_B_T);
    const da1 = whiteDwarfProfile(1);

    expect(da7.denomination).toBe("DA7");
    expect(da7.radius).toBeCloseTo(32, 6);
    expect(da7.mass).toBeCloseTo(3600, 6);

    expect(siriusB.denomination).toBe("DA2");
    expect(siriusB.label).toBe("DA2 · Sirius B");
    expect(siriusB.radius).toBeCloseTo(20, 6);
    expect(siriusB.mass).toBeCloseTo(5600, 6);

    expect(da1.denomination).toBe("DA1");
    expect(da1.radius).toBeCloseTo(12, 6);
    expect(da1.mass).toBeCloseTo(8800, 6);
  });

  it("decreases radius and increases mass monotonically across [0, 1]", () => {
    let prev = whiteDwarfProfile(0);
    for (let step = 1; step <= 20; step++) {
      const next = whiteDwarfProfile(step / 20);
      expect(next.radius).toBeLessThan(prev.radius);
      expect(next.mass).toBeGreaterThan(prev.mass);
      expect(next.gravityReach).toBeGreaterThan(prev.gravityReach);
      expect(next.surfacePull).toBeGreaterThan(prev.surfacePull);
      prev = next;
    }
  });

  it("computes gravity reach via massWellReach and surface pull accurately", () => {
    const siriusB = whiteDwarfProfile(SIRIUS_B_T);
    expect(siriusB.gravityReach).toBeCloseTo(
      massWellReach(5600, GRAVITY_TUNING.cutoff, GRAVITY_TUNING.falloff),
      8,
    );
    expect(siriusB.surfacePull).toBeCloseTo((1000 * 5600) / (20 * 20), 8);

    expect(G7_REFERENCE.radius).toBe(70);
    expect(G7_REFERENCE.mass).toBe(GRAVITY_TUNING.sunMass);
    expect(G7_REFERENCE.hazardReach).toBe(100);
    expect(G7_REFERENCE.collectionReach).toBe(G7_REFERENCE.gravityReach);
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
    expect(createDebrisBelt("off", 20)).toEqual([]);

    const sparseA = createDebrisBelt("sparse", 20);
    const sparseB = createDebrisBelt("sparse", 20);
    expect(sparseA).toHaveLength(26);
    expect(sparseA).toEqual(sparseB);

    const dense = createDebrisBelt("dense", 20);
    expect(dense).toHaveLength(64);
  });

  it("keeps shards outside the star surface with Keplerian omega ∝ r^-1.5 and 5-7 vertices", () => {
    const starRadius = 32;
    const minOrbit = Math.max(starRadius + 24, 52);
    const shards = createDebrisBelt("dense", starRadius);

    for (const shard of shards) {
      expect(shard.orbitRadius).toBeGreaterThanOrEqual(minOrbit);
      expect(shard.orbitRadius).toBeLessThanOrEqual(155);
      expect(shard.radius).toBeGreaterThanOrEqual(2.2);
      expect(shard.radius).toBeLessThanOrEqual(6.5);
      expect(shard.vertices.length).toBeGreaterThanOrEqual(5);
      expect(shard.vertices.length).toBeLessThanOrEqual(7);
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
