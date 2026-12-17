import { MASS_WELL_G, massWellReach } from "@void-drift/core";
import { ATMOSPHERE_TUNING, GRAVITY_TUNING } from "@void-drift/mode-a";

export type StarClassId = "G4" | "G7" | "G14";
export type FieldScalingMode =
  | "current-law"
  | "rescaled-ref"
  | "surface-offset";
export type PlanetScaleId = "moon" | "habitable" | "outer-mercurial";

export const STAR_CLASSES: readonly StarClassId[] = ["G4", "G7", "G14"];

export const STAR_BASE_RADIUS: Record<StarClassId, number> = {
  G4: 36,
  G7: 70,
  G14: 140,
};

export const FIELD_MODES: readonly {
  id: FieldScalingMode;
  label: string;
}[] = [
  { id: "current-law", label: "Current law" },
  { id: "rescaled-ref", label: "Rescaled ref" },
  { id: "surface-offset", label: "Surface offset" },
] as const;

export const ZOOM_1X_CSS_PER_UNIT = 0.5;
export const ARRIVAL_OFFSET_FROM_BORDER = 20;
export const ARRIVAL_SHIP_HALF = 35;
export const ARRIVAL_SPEED = 600;
export const CRUISE_SPEED = 375;
export const LIFE_SUPPORT_DRAIN_PER_SEC = 0.8;

export const SCALE_BOUNDS = {
  starScale: { min: 1.0, max: 3.5, step: 0.1 },
  planetScale: { min: 1.0, max: 2.5, step: 0.1 },
  spacingScale: { min: 0.8, max: 2.5, step: 0.05 },
  arenaRadius: { min: 1200, max: 4500, step: 100 },
} as const;

const G7_REFERENCE_RADIUS = STAR_BASE_RADIUS.G7;
const CUTOFF = GRAVITY_TUNING.cutoff;
const FALLOFF = GRAVITY_TUNING.falloff;
const SUN_REF_MASS = GRAVITY_TUNING.sunMass;
const G7_BASE_GRAVITY_REACH = massWellReach(SUN_REF_MASS, CUTOFF, FALLOFF);

const MERCURIAL_BASE_RADIUS = 27;
const MERCURIAL_BASE_ORBIT = 258;
const HABITABLE_BASE_RADIUS = 41.5;
const HABITABLE_BASE_ORBIT = 666.6;
const HABITABLE_BASE_ATMOS = ATMOSPHERE_TUNING.habitable.depth; // 10 u

// Baseline surface gaps at G7 (1x, 1x, 1.0 spacing, held 10u atmosphere):
// P1 outer edge = 258 + 27 = 285 u
// Habitable inner edge = 666.6 - (41.5 + 10) = 615.1 u => gap = 330.1 u
// Habitable outer edge = 666.6 + 51.5 = 718.1 u
const BASE_GAP_P1_TO_HABITABLE =
  HABITABLE_BASE_ORBIT -
  (HABITABLE_BASE_RADIUS + HABITABLE_BASE_ATMOS) -
  (MERCURIAL_BASE_ORBIT + MERCURIAL_BASE_RADIUS);

// Current solar-system.ts outer Mercurial conjunction spacing at baseline:
// habOrbit + habReach + outerReach - 0.1 * min(habReach, outerReach) - outerRadius - habOuterEdge
const BASE_HAB_MASS =
  GRAVITY_TUNING.habitable.referenceMass *
  (GRAVITY_TUNING.habitable.coreFraction +
    ((1 - GRAVITY_TUNING.habitable.coreFraction) * HABITABLE_BASE_RADIUS) /
      GRAVITY_TUNING.habitable.referenceRadius);
const BASE_OUTER_MASS = GRAVITY_TUNING.mercurial.referenceMass;
const BASE_HAB_REACH = massWellReach(BASE_HAB_MASS, CUTOFF, FALLOFF);
const BASE_OUTER_REACH = massWellReach(BASE_OUTER_MASS, CUTOFF, FALLOFF);
const BASE_OUTER_ORBIT =
  HABITABLE_BASE_ORBIT +
  BASE_HAB_REACH +
  BASE_OUTER_REACH -
  0.1 * Math.min(BASE_HAB_REACH, BASE_OUTER_REACH);
const BASE_GAP_HABITABLE_TO_P3 =
  BASE_OUTER_ORBIT -
  MERCURIAL_BASE_RADIUS -
  (HABITABLE_BASE_ORBIT + HABITABLE_BASE_RADIUS + HABITABLE_BASE_ATMOS);

export interface ScaleLayoutInput {
  starClass: StarClassId;
  starScale: number;
  planetScale: number;
  spacingScale: number;
  arenaRadius: number;
  fieldMode: FieldScalingMode;
  scaleAtmosphere?: boolean;
  viewportWidth?: number;
  viewportHeight?: number;
}

export const DEFAULT_SCALE_LAYOUT_INPUT: ScaleLayoutInput = {
  starClass: "G7",
  starScale: 2.0,
  planetScale: 1.6,
  spacingScale: 1.4,
  arenaRadius: 2200,
  fieldMode: "rescaled-ref",
  scaleAtmosphere: false,
  viewportWidth: 1056,
  viewportHeight: 540,
};

export interface ScaleLayoutPreset {
  id: string;
  label: string;
  params: Omit<ScaleLayoutInput, "viewportWidth" | "viewportHeight">;
}

export const SCALE_LAYOUT_PRESETS: readonly ScaleLayoutPreset[] = [
  {
    id: "current",
    label: "Current (1200 u)",
    params: {
      starClass: "G7",
      starScale: 1.0,
      planetScale: 1.0,
      spacingScale: 1.0,
      arenaRadius: 1200,
      fieldMode: "current-law",
      scaleAtmosphere: false,
    },
  },
  {
    id: "hyp-2x",
    label: "Hypothesis 2× / 1.6×",
    params: {
      starClass: "G7",
      starScale: 2.0,
      planetScale: 1.6,
      spacingScale: 1.45,
      arenaRadius: 2200,
      fieldMode: "rescaled-ref",
      scaleAtmosphere: false,
    },
  },
  {
    id: "hyp-3x",
    label: "Hypothesis 3× / 1.6×",
    params: {
      starClass: "G7",
      starScale: 3.0,
      planetScale: 1.6,
      spacingScale: 1.8,
      arenaRadius: 3000,
      fieldMode: "rescaled-ref",
      scaleAtmosphere: false,
    },
  },
  {
    id: "wide-3x",
    label: "Wide 3× / 2×",
    params: {
      starClass: "G7",
      starScale: 3.0,
      planetScale: 2.0,
      spacingScale: 2.1,
      arenaRadius: 3600,
      fieldMode: "rescaled-ref",
      scaleAtmosphere: false,
    },
  },
] as const;

export interface ScaledStarLayout {
  starClass: StarClassId;
  denomination: string;
  baseRadius: number;
  radius: number;
  diameter: number;
  hazardReach: number;
  collectionReach: number;
  gravityReach: number;
  mass: number;
  limbPull: number;
}

export interface ScaledPlanetLayout {
  id: PlanetScaleId;
  label: string;
  systemPosition: 1 | 2 | 3;
  baseRadius: number;
  radius: number;
  diameter: number;
  atmosphereDepth: number;
  outerRadius: number;
  orbitRadius: number;
  innerEdge: number;
  outerEdge: number;
  mass: number;
  gravityReach: number;
  limbPull: number;
}

export interface SurfaceGapDiagnostic {
  id: "star-p1" | "p1-habitable" | "habitable-p3" | "p3-warp";
  label: string;
  gapU: number;
  transitCruiseSec: number;
}

export interface EntryZoomMetrics {
  shipX: number;
  shipHalf: number;
  spanX: number;
  spanY: number;
  centerX: number;
  centerY: number;
  clearancePx: number;
  fitPixelsPerUnit: number;
  fitZoomMultiplier: number;
  entryPixelsPerUnit: number;
  entryZoomMultiplier: number;
  zoomInSecondsTo1x: number;
}

export type LayoutWarningKind =
  | "star-overlap"
  | "star-hazard"
  | "star-collection"
  | "planet-overlap"
  | "arena-exceeded";

export interface LayoutWarning {
  kind: LayoutWarningKind;
  severity: "error" | "warn";
  message: string;
}

export interface ScaleLayoutResult {
  input: Required<ScaleLayoutInput>;
  star: ScaledStarLayout;
  planets: readonly [
    ScaledPlanetLayout,
    ScaledPlanetLayout,
    ScaledPlanetLayout,
  ];
  gaps: readonly [
    SurfaceGapDiagnostic,
    SurfaceGapDiagnostic,
    SurfaceGapDiagnostic,
    SurfaceGapDiagnostic,
  ];
  entry: EntryZoomMetrics;
  transit: {
    edgeToStarDistance: number;
    edgeToStarArrivalSec: number;
    edgeToStarCruiseSec: number;
    lifeSupportEnergyPerRadius: number;
  };
  warnings: readonly LayoutWarning[];
  hasBlockingWarnings: boolean;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function normalizeInput(input: ScaleLayoutInput): Required<ScaleLayoutInput> {
  return {
    starClass: input.starClass,
    starScale: clamp(
      input.starScale,
      SCALE_BOUNDS.starScale.min,
      SCALE_BOUNDS.starScale.max,
    ),
    planetScale: clamp(
      input.planetScale,
      SCALE_BOUNDS.planetScale.min,
      SCALE_BOUNDS.planetScale.max,
    ),
    spacingScale: clamp(
      input.spacingScale,
      SCALE_BOUNDS.spacingScale.min,
      SCALE_BOUNDS.spacingScale.max,
    ),
    arenaRadius: clamp(
      input.arenaRadius,
      SCALE_BOUNDS.arenaRadius.min,
      SCALE_BOUNDS.arenaRadius.max,
    ),
    fieldMode: input.fieldMode,
    scaleAtmosphere: input.scaleAtmosphere ?? false,
    viewportWidth: Math.max(1, input.viewportWidth ?? 1056),
    viewportHeight: Math.max(1, input.viewportHeight ?? 540),
  };
}

/** Computes scaled star fields and effective mass/limb pull under the chosen field law. */
export function computeStarFields(
  starClass: StarClassId,
  starScale: number,
  fieldMode: FieldScalingMode,
): ScaledStarLayout {
  const baseRadius = STAR_BASE_RADIUS[starClass];
  const radius = baseRadius * starScale;
  const sBase = baseRadius / G7_REFERENCE_RADIUS;

  let hazardReach: number;
  let collectionReach: number;
  let gravityReach: number;
  let mass: number;

  if (fieldMode === "current-law") {
    const s = radius / G7_REFERENCE_RADIUS;
    hazardReach = 100 * s;
    collectionReach = G7_BASE_GRAVITY_REACH * s;
    mass = SUN_REF_MASS * s ** 2.9;
    gravityReach = massWellReach(mass, CUTOFF, FALLOFF);
  } else if (fieldMode === "rescaled-ref") {
    const s = radius / (G7_REFERENCE_RADIUS * starScale);
    hazardReach = 100 * s * starScale;
    collectionReach = G7_BASE_GRAVITY_REACH * s * starScale;
    gravityReach = G7_BASE_GRAVITY_REACH * s ** 1.45 * starScale;
    mass = (gravityReach * gravityReach * CUTOFF) / MASS_WELL_G;
  } else {
    const baseHazard = 100 * sBase;
    const baseCollection = G7_BASE_GRAVITY_REACH * sBase;
    const baseMass = SUN_REF_MASS * sBase ** 2.9;
    const baseGravity = massWellReach(baseMass, CUTOFF, FALLOFF);

    hazardReach = radius + (baseHazard - baseRadius);
    collectionReach = radius + (baseCollection - baseRadius);
    gravityReach = radius + (baseGravity - baseRadius);
    mass = (gravityReach * gravityReach * CUTOFF) / MASS_WELL_G;
  }

  const limbPull = (MASS_WELL_G * mass) / (radius * radius);

  return {
    starClass,
    denomination: `${starClass}${starScale === 1 ? "" : ` (${starScale.toFixed(1)}×)`}`,
    baseRadius,
    radius,
    diameter: radius * 2,
    hazardReach,
    collectionReach,
    gravityReach,
    mass,
    limbPull,
  };
}

/** Extends production Mercurial mass law beyond the 36 u runtime guard. */
export function computeMercurialMass(radius: number): number {
  const profile = GRAVITY_TUNING.mercurial;
  return (
    profile.referenceMass *
    (profile.coreFraction +
      (1 - profile.coreFraction) * (radius / profile.referenceRadius) ** 2)
  );
}

/** Extends production Habitable mass law beyond the 49.8 u runtime guard. */
export function computeHabitableMass(radius: number): number {
  const profile = GRAVITY_TUNING.habitable;
  return (
    profile.referenceMass *
    (profile.coreFraction +
      ((1 - profile.coreFraction) * radius) / profile.referenceRadius)
  );
}

/**
 * Matches Camera.ts entrance framing: fits star [-starRadius, +starRadius] and
 * arriving ship [shipX - shipHalf, shipX + shipHalf] inside the viewport with
 * 16 px clearance, clamped at 1x (0.5 CSS px/u) on the upper side.
 */
export function computeEntryZoom(options: {
  starRadius: number;
  arenaRadius: number;
  viewportWidth: number;
  viewportHeight: number;
  shipHalf?: number;
}): EntryZoomMetrics {
  const shipHalf = options.shipHalf ?? ARRIVAL_SHIP_HALF;
  const shipX = options.arenaRadius - ARRIVAL_OFFSET_FROM_BORDER;
  const left = -options.starRadius;
  const right = shipX + shipHalf;
  const top = -Math.max(options.starRadius, shipHalf);
  const bottom = Math.max(options.starRadius, shipHalf);

  const shortSide = Math.max(
    1,
    Math.min(options.viewportWidth, options.viewportHeight),
  );
  const clearancePx = Math.min(16, shortSide / 4);
  const spanX = right - left;
  const spanY = bottom - top;
  const halfWidth = Math.max(1, options.viewportWidth / 2 - clearancePx);
  const halfHeight = Math.max(1, options.viewportHeight / 2 - clearancePx);

  const fitPixelsPerUnit = Math.min(
    halfWidth / Math.max(spanX / 2, 1),
    halfHeight / Math.max(spanY / 2, 1),
  );
  const entryPixelsPerUnit = Math.min(
    ZOOM_1X_CSS_PER_UNIT,
    Math.max(0.01, fitPixelsPerUnit),
  );
  const entryZoomMultiplier = entryPixelsPerUnit / ZOOM_1X_CSS_PER_UNIT;
  const fitZoomMultiplier = fitPixelsPerUnit / ZOOM_1X_CSS_PER_UNIT;
  const zoomInSecondsTo1x = Math.max(0, Math.log2(1 / entryZoomMultiplier));

  return {
    shipX,
    shipHalf,
    spanX,
    spanY,
    centerX: (left + right) / 2,
    centerY: 0,
    clearancePx,
    fitPixelsPerUnit,
    fitZoomMultiplier,
    entryPixelsPerUnit,
    entryZoomMultiplier,
    zoomInSecondsTo1x,
  };
}

export function computeScaleLayout(
  rawInput: ScaleLayoutInput,
): ScaleLayoutResult {
  const input = normalizeInput(rawInput);
  const star = computeStarFields(
    input.starClass,
    input.starScale,
    input.fieldMode,
  );

  const p1Radius = MERCURIAL_BASE_RADIUS * input.planetScale;
  const habRadius = HABITABLE_BASE_RADIUS * input.planetScale;
  const habAtmos = input.scaleAtmosphere
    ? HABITABLE_BASE_ATMOS * input.planetScale
    : HABITABLE_BASE_ATMOS;
  const p3Radius = MERCURIAL_BASE_RADIUS * input.planetScale;

  // At 1x starScale and 1.0 spacingScale, reproduces 258 * (baseStar / 70)
  // (258 u for G7, 132.7 u for G4, 516 u for G14) and expands smoothly with
  // both starScale and spacingScale without silently clamping over hazard.
  const classScale = star.baseRadius / G7_REFERENCE_RADIUS;
  const p1Orbit =
    MERCURIAL_BASE_ORBIT * classScale * input.spacingScale +
    (star.radius - star.baseRadius) * 0.65;
  const p1OuterEdge = p1Orbit + p1Radius;

  const habOuterRadius = habRadius + habAtmos;
  const habOrbit =
    p1OuterEdge +
    BASE_GAP_P1_TO_HABITABLE * input.spacingScale +
    habOuterRadius;
  const habOuterEdge = habOrbit + habOuterRadius;

  const p3Orbit =
    habOuterEdge + BASE_GAP_HABITABLE_TO_P3 * input.spacingScale + p3Radius;

  const makePlanet = (
    id: PlanetScaleId,
    label: string,
    systemPosition: 1 | 2 | 3,
    baseRadius: number,
    radius: number,
    atmosphereDepth: number,
    orbitRadius: number,
    mass: number,
  ): ScaledPlanetLayout => {
    const outerRadius = radius + atmosphereDepth;
    return {
      id,
      label,
      systemPosition,
      baseRadius,
      radius,
      diameter: radius * 2,
      atmosphereDepth,
      outerRadius,
      orbitRadius,
      innerEdge: orbitRadius - outerRadius,
      outerEdge: orbitRadius + outerRadius,
      mass,
      gravityReach: massWellReach(mass, CUTOFF, FALLOFF),
      limbPull: (MASS_WELL_G * mass) / (radius * radius),
    };
  };

  const p1 = makePlanet(
    "moon",
    "Mercurial 1",
    1,
    MERCURIAL_BASE_RADIUS,
    p1Radius,
    0,
    p1Orbit,
    computeMercurialMass(p1Radius),
  );
  const habitable = makePlanet(
    "habitable",
    "Habitable",
    2,
    HABITABLE_BASE_RADIUS,
    habRadius,
    habAtmos,
    habOrbit,
    computeHabitableMass(habRadius),
  );
  const p3 = makePlanet(
    "outer-mercurial",
    "Mercurial 2",
    3,
    MERCURIAL_BASE_RADIUS,
    p3Radius,
    0,
    p3Orbit,
    computeMercurialMass(p3Radius),
  );

  const planets: readonly [
    ScaledPlanetLayout,
    ScaledPlanetLayout,
    ScaledPlanetLayout,
  ] = [p1, habitable, p3];

  const makeGap = (
    id: SurfaceGapDiagnostic["id"],
    label: string,
    gapU: number,
  ): SurfaceGapDiagnostic => ({
    id,
    label,
    gapU,
    transitCruiseSec: Math.max(0, gapU) / CRUISE_SPEED,
  });

  const gaps: readonly [
    SurfaceGapDiagnostic,
    SurfaceGapDiagnostic,
    SurfaceGapDiagnostic,
    SurfaceGapDiagnostic,
  ] = [
    makeGap("star-p1", "Star → P1", p1.innerEdge - star.radius),
    makeGap(
      "p1-habitable",
      "P1 → Habitable",
      habitable.innerEdge - p1.outerEdge,
    ),
    makeGap(
      "habitable-p3",
      "Habitable → P3",
      p3.innerEdge - habitable.outerEdge,
    ),
    makeGap("p3-warp", "P3 → Warp", input.arenaRadius - p3.outerEdge),
  ];

  const entry = computeEntryZoom({
    starRadius: star.radius,
    arenaRadius: input.arenaRadius,
    viewportWidth: input.viewportWidth,
    viewportHeight: input.viewportHeight,
  });

  const edgeToStarDistance = Math.max(
    0,
    input.arenaRadius - ARRIVAL_OFFSET_FROM_BORDER - star.radius,
  );

  const warnings: LayoutWarning[] = [];
  for (const planet of planets) {
    if (planet.innerEdge <= star.radius) {
      warnings.push({
        kind: "star-overlap",
        severity: "error",
        message: `${planet.label} overlaps star surface (${Math.round(planet.innerEdge)} u ≤ ${Math.round(star.radius)} u)`,
      });
    } else if (planet.innerEdge <= star.hazardReach) {
      warnings.push({
        kind: "star-hazard",
        severity: "error",
        message: `${planet.label} touches star hazard (${Math.round(planet.innerEdge)} u ≤ ${Math.round(star.hazardReach)} u)`,
      });
    }
    if (planet.outerEdge >= input.arenaRadius) {
      warnings.push({
        kind: "arena-exceeded",
        severity: "error",
        message: `${planet.label} exceeds ${Math.round(input.arenaRadius)} u warp boundary (${Math.round(planet.outerEdge)} u)`,
      });
    }
  }

  for (let i = 0; i < planets.length - 1; i++) {
    const inner = planets[i];
    const outer = planets[i + 1];
    if (inner.outerEdge >= outer.innerEdge) {
      warnings.push({
        kind: "planet-overlap",
        severity: "error",
        message: `${inner.label} and ${outer.label} overlap (${Math.round(outer.innerEdge - inner.outerEdge)} u)`,
      });
    }
  }

  if (habitable.innerEdge < star.collectionReach) {
    warnings.push({
      kind: "star-collection",
      severity: "warn",
      message: `Habitable enters star collection (${Math.round(habitable.innerEdge)} u < ${Math.round(star.collectionReach)} u)`,
    });
  }

  return {
    input,
    star,
    planets,
    gaps,
    entry,
    transit: {
      edgeToStarDistance,
      edgeToStarArrivalSec: edgeToStarDistance / ARRIVAL_SPEED,
      edgeToStarCruiseSec: edgeToStarDistance / CRUISE_SPEED,
      lifeSupportEnergyPerRadius:
        (input.arenaRadius / CRUISE_SPEED) * LIFE_SUPPORT_DRAIN_PER_SEC,
    },
    warnings,
    hasBlockingWarnings: warnings.some(
      (warning) => warning.severity === "error",
    ),
  };
}
