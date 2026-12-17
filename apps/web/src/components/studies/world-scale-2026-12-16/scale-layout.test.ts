import { massWellReach } from "@void-drift/core";
import { GRAVITY_TUNING } from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import {
  ARRIVAL_OFFSET_FROM_BORDER,
  ARRIVAL_SHIP_HALF,
  ARRIVAL_SPEED,
  CRUISE_SPEED,
  computeEntryZoom,
  computeScaleLayout,
  computeStarFields,
  DEFAULT_SCALE_LAYOUT_INPUT,
  LIFE_SUPPORT_DRAIN_PER_SEC,
  SCALE_LAYOUT_PRESETS,
  ZOOM_1X_CSS_PER_UNIT,
} from "./scale-layout";

describe("scale-layout", () => {
  it("matches current baseline values on the Current (1200 u) preset", () => {
    const currentPreset = SCALE_LAYOUT_PRESETS.find((p) => p.id === "current");
    expect(currentPreset).toBeDefined();
    if (!currentPreset) return;

    const layout = computeScaleLayout({
      ...currentPreset.params,
      viewportWidth: 1056,
      viewportHeight: 540,
    });

    expect(layout.star.radius).toBe(70);
    expect(layout.star.hazardReach).toBeCloseTo(100, 6);
    expect(layout.star.mass).toBeCloseTo(GRAVITY_TUNING.sunMass, 6);
    expect(layout.star.gravityReach).toBeCloseTo(
      massWellReach(
        GRAVITY_TUNING.sunMass,
        GRAVITY_TUNING.cutoff,
        GRAVITY_TUNING.falloff,
      ),
      6,
    );
    expect(layout.star.limbPull).toBeCloseTo(
      (1000 * GRAVITY_TUNING.sunMass) / (70 * 70),
      6,
    );

    const [p1, hab, p3] = layout.planets;
    expect(p1.radius).toBe(27);
    expect(p1.orbitRadius).toBeCloseTo(258, 6);
    expect(hab.radius).toBe(41.5);
    expect(hab.atmosphereDepth).toBe(10);
    expect(hab.orbitRadius).toBeCloseTo(666.6, 6);
    expect(p3.radius).toBe(27);
    expect(p3.orbitRadius).toBeGreaterThan(hab.orbitRadius);
    expect(p3.outerEdge).toBeLessThan(1200);
    expect(layout.hasBlockingWarnings).toBe(false);
  });

  it("matches across all three field-scaling modes when starScale is 1.0", () => {
    for (const starClass of ["G4", "G7", "G14"] as const) {
      const current = computeStarFields(starClass, 1.0, "current-law");
      const rescaled = computeStarFields(starClass, 1.0, "rescaled-ref");
      const surface = computeStarFields(starClass, 1.0, "surface-offset");

      for (const field of [
        "radius",
        "hazardReach",
        "collectionReach",
        "gravityReach",
        "mass",
        "limbPull",
      ] as const) {
        expect(rescaled[field]).toBeCloseTo(current[field], 8);
        expect(surface[field]).toBeCloseTo(current[field], 8);
      }
    }
  });

  it("distinguishes current-law limb-pull explosion, rescaled-ref constant limb pull, and surface-offset clearance", () => {
    const base = computeStarFields("G7", 1.0, "current-law");
    const current2x = computeStarFields("G7", 2.0, "current-law");
    const rescaled2x = computeStarFields("G7", 2.0, "rescaled-ref");
    const surface2x = computeStarFields("G7", 2.0, "surface-offset");

    // current-law: surface gravity grows as s^0.9 and reach as s^1.45
    expect(current2x.limbPull).toBeCloseTo(base.limbPull * 2 ** 0.9, 6);
    expect(current2x.gravityReach).toBeCloseTo(
      base.gravityReach * 2 ** 1.45,
      6,
    );

    // rescaled-ref: reaches scale linearly with starScale while limb pull stays invariant
    expect(rescaled2x.hazardReach).toBeCloseTo(base.hazardReach * 2, 6);
    expect(rescaled2x.collectionReach).toBeCloseTo(base.collectionReach * 2, 6);
    expect(rescaled2x.gravityReach).toBeCloseTo(base.gravityReach * 2, 6);
    expect(rescaled2x.limbPull).toBeCloseTo(base.limbPull, 6);

    // surface-offset: surface-to-edge thickness remains identical to base class
    expect(surface2x.hazardReach - surface2x.radius).toBeCloseTo(
      base.hazardReach - base.radius,
      6,
    );
    expect(surface2x.collectionReach - surface2x.radius).toBeCloseTo(
      base.collectionReach - base.radius,
      6,
    );
    expect(surface2x.gravityReach - surface2x.radius).toBeCloseTo(
      base.gravityReach - base.radius,
      6,
    );
    expect(surface2x.limbPull).toBeLessThan(base.limbPull);
  });

  it("extends planet gravity math beyond production 36u/49.8u guards without throwing", () => {
    const layout = computeScaleLayout({
      ...DEFAULT_SCALE_LAYOUT_INPUT,
      planetScale: 2.5,
      spacingScale: 2.2,
      arenaRadius: 4200,
      scaleAtmosphere: true,
    });

    const [p1, hab, p3] = layout.planets;
    expect(p1.radius).toBeCloseTo(67.5, 6); // > 36 u guard
    expect(hab.radius).toBeCloseTo(103.75, 6); // > 49.8 u guard
    expect(hab.atmosphereDepth).toBeCloseTo(25, 6);
    expect(p3.radius).toBeCloseTo(67.5, 6);
    expect(p1.gravityReach).toBeGreaterThan(p1.radius);
    expect(hab.gravityReach).toBeGreaterThan(hab.outerRadius);
  });

  it("computes Entry zoom with 16 px clearance, 1x upper clamp, and Target Camera zoom-in time", () => {
    // Wide stage at 1200 u fits tighter than 1x -> clamped at 0.5 px/u (1.0x, 0 s zoom-in)
    const compactEntry = computeEntryZoom({
      starRadius: 70,
      arenaRadius: 1200,
      viewportWidth: 1056,
      viewportHeight: 540,
    });
    expect(compactEntry.fitPixelsPerUnit).toBeGreaterThan(ZOOM_1X_CSS_PER_UNIT);
    expect(compactEntry.entryPixelsPerUnit).toBe(ZOOM_1X_CSS_PER_UNIT);
    expect(compactEntry.entryZoomMultiplier).toBe(1);
    expect(compactEntry.zoomInSecondsTo1x).toBe(0);
    expect(compactEntry.centerX).toBeCloseTo(
      (-70 + (1200 - ARRIVAL_OFFSET_FROM_BORDER + ARRIVAL_SHIP_HALF)) / 2,
      6,
    );

    // Wide arena on 1056 px stage drops below 1x and reports exact zoom-in seconds at x2/s
    const wideEntry = computeEntryZoom({
      starRadius: 210,
      arenaRadius: 3600,
      viewportWidth: 1056,
      viewportHeight: 540,
    });
    const expectedSpanX =
      210 + (3600 - ARRIVAL_OFFSET_FROM_BORDER + ARRIVAL_SHIP_HALF);
    const expectedFit = (1056 - 32) / expectedSpanX;
    expect(wideEntry.fitPixelsPerUnit).toBeCloseTo(expectedFit, 6);
    expect(wideEntry.entryPixelsPerUnit).toBeCloseTo(expectedFit, 6);
    expect(wideEntry.entryZoomMultiplier).toBeCloseTo(
      expectedFit / ZOOM_1X_CSS_PER_UNIT,
      6,
    );
    expect(wideEntry.zoomInSecondsTo1x).toBeCloseTo(
      Math.log2(1 / wideEntry.entryZoomMultiplier),
      6,
    );
  });

  it("reports transit times, surface gaps, and life-support drain accurately", () => {
    const layout = computeScaleLayout({
      ...DEFAULT_SCALE_LAYOUT_INPUT,
      starClass: "G7",
      starScale: 2.0,
      planetScale: 1.6,
      spacingScale: 1.45,
      arenaRadius: 2200,
    });

    const expectedDistance = 2200 - ARRIVAL_OFFSET_FROM_BORDER - 140;
    expect(layout.transit.edgeToStarDistance).toBe(expectedDistance);
    expect(layout.transit.edgeToStarArrivalSec).toBeCloseTo(
      expectedDistance / ARRIVAL_SPEED,
      6,
    );
    expect(layout.transit.edgeToStarCruiseSec).toBeCloseTo(
      expectedDistance / CRUISE_SPEED,
      6,
    );
    expect(layout.transit.lifeSupportEnergyPerRadius).toBeCloseTo(
      (2200 / CRUISE_SPEED) * LIFE_SUPPORT_DRAIN_PER_SEC,
      6,
    );

    const [starToP1, p1ToHab, habToP3, p3ToWarp] = layout.gaps;
    const [p1, hab, p3] = layout.planets;
    expect(starToP1.gapU).toBeCloseTo(p1.innerEdge - layout.star.radius, 6);
    expect(p1ToHab.gapU).toBeCloseTo(hab.innerEdge - p1.outerEdge, 6);
    expect(habToP3.gapU).toBeCloseTo(p3.innerEdge - hab.outerEdge, 6);
    expect(p3ToWarp.gapU).toBeCloseTo(2200 - p3.outerEdge, 6);
    for (const gap of layout.gaps) {
      expect(gap.transitCruiseSec).toBeCloseTo(
        Math.max(0, gap.gapU) / CRUISE_SPEED,
        6,
      );
    }
  });

  it("flags star-hazard, arena-exceeded, and star-collection warnings when pushed tight or oversized", () => {
    const tightLayout = computeScaleLayout({
      starClass: "G7",
      starScale: 3.0,
      planetScale: 2.0,
      spacingScale: 0.8,
      arenaRadius: 1200,
      fieldMode: "rescaled-ref",
    });

    const tightKinds = new Set(tightLayout.warnings.map((w) => w.kind));
    expect(tightKinds.has("star-hazard")).toBe(true);
    expect(tightKinds.has("star-collection")).toBe(true);
    expect(tightLayout.hasBlockingWarnings).toBe(true);

    const oversizedLayout = computeScaleLayout({
      starClass: "G7",
      starScale: 3.0,
      planetScale: 2.0,
      spacingScale: 1.4,
      arenaRadius: 1200,
      fieldMode: "rescaled-ref",
    });

    const oversizedKinds = new Set(oversizedLayout.warnings.map((w) => w.kind));
    expect(oversizedKinds.has("arena-exceeded")).toBe(true);
    expect(oversizedLayout.hasBlockingWarnings).toBe(true);
  });

  it("keeps all four study presets free of blocking overlap or boundary warnings", () => {
    for (const preset of SCALE_LAYOUT_PRESETS) {
      const layout = computeScaleLayout(preset.params);
      expect(layout.hasBlockingWarnings).toBe(false);
    }
  });
});
