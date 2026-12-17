import {
  applyYellowFamilyProfile,
  massWellPull,
  massWellReach,
  type Star,
  starReferenceRadius,
  Vec2,
  YELLOW_FAMILY_RADIUS,
} from "@void-drift/core";
import { GRAVITY_TUNING } from "@void-drift/mode-a";

export type WhiteDwarfPresetId = "da7" | "sirius-b" | "da1";

export interface WhiteDwarfPreset {
  id: WhiteDwarfPresetId;
  label: string;
  t: number;
}

export const SIRIUS_B_T = 0.55;
export const D_RADIUS_MIN = 99;
export const D_RADIUS_MAX = (99 * 100) / 62;

export const WHITE_DWARF_PRESETS: readonly WhiteDwarfPreset[] = [
  { id: "da7", label: "DA7 Cool", t: 0 },
  { id: "sirius-b", label: "Sirius B", t: SIRIUS_B_T },
  { id: "da1", label: "DA1 Extreme", t: 1 },
] as const;

export interface StarReferenceProfile {
  denomination: string;
  radius: number;
  referenceRadius: number;
  radiusDelta: number;
  mass: number;
  gravityReach: number;
  hazardReach: number;
  collectionReach: number;
  surfacePull: number;
}

function buildCurrentG7Reference(): StarReferenceProfile {
  const star: Star = {
    pos: new Vec2(0, 0),
    radius: YELLOW_FAMILY_RADIUS.reference,
    influenceRadius: 0,
    mass: GRAVITY_TUNING.sunMass,
    color: "#ffaa00",
    glowColor: "#ffaa00",
    type: "G",
    powerMultiplier: 1,
    burnMultiplier: 1,
    pulseSpeed: 1,
  };
  applyYellowFamilyProfile(
    star,
    YELLOW_FAMILY_RADIUS.reference,
    GRAVITY_TUNING,
    false,
  );
  const referenceRadius = starReferenceRadius(star);
  return {
    denomination: star.denomination ?? "G7",
    radius: star.radius,
    referenceRadius,
    radiusDelta: star.massWell?.radiusDelta ?? 0,
    mass: star.mass,
    gravityReach: star.influenceRadius,
    hazardReach: star.damageField?.reach ?? 0,
    collectionReach: star.collectionField?.reach ?? 0,
    surfacePull: massWellPull(
      referenceRadius,
      star.mass,
      GRAVITY_TUNING.falloff,
    ),
  };
}

export const G7_REFERENCE: StarReferenceProfile = buildCurrentG7Reference();

export interface WhiteDwarfPalette {
  core: string;
  coronaInner: string;
  coronaOuter: string;
  accent: string;
}

export interface WhiteDwarfProfile extends StarReferenceProfile {
  t: number;
  label: string;
  temperatureK: number;
  palette: WhiteDwarfPalette;
}

const PALETTE_ANCHORS = [
  {
    t: 0,
    core: "#fffaf0",
    coronaInner: "#f5ebd6",
    coronaOuter: "#d6c8b2",
    accent: "#ffe6be",
  },
  {
    t: SIRIUS_B_T,
    core: "#ffffff",
    coronaInner: "#d8f2ff",
    coronaOuter: "#8cd0ff",
    accent: "#9ee8ff",
  },
  {
    t: 1,
    core: "#f2f8ff",
    coronaInner: "#bde0ff",
    coronaOuter: "#7ea8ff",
    accent: "#c2b8ff",
  },
] as const;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function hexChannels(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

function mixHex(from: string, to: string, ratio: number): string {
  const r = clamp01(ratio);
  const a = hexChannels(from);
  const b = hexChannels(to);
  return `#${a
    .map((channel, index) =>
      Math.round(channel + (b[index] - channel) * r)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function whiteDwarfPalette(t: number): WhiteDwarfPalette {
  const [cool, sirius, extreme] = PALETTE_ANCHORS;
  const lower = t <= sirius.t ? cool : sirius;
  const upper = t <= sirius.t ? sirius : extreme;
  const ratio = (t - lower.t) / (upper.t - lower.t);
  return {
    core: mixHex(lower.core, upper.core, ratio),
    coronaInner: mixHex(lower.coronaInner, upper.coronaInner, ratio),
    coronaOuter: mixHex(lower.coronaOuter, upper.coronaOuter, ratio),
    accent: mixHex(lower.accent, upper.accent, ratio),
  };
}

/**
 * Computes the provisional D/DA white-dwarf profile for `t` in `[0, 1]`.
 * Inverted mass-radius relation on the 99–159.7 u dimensional reference:
 * - `t = 0` (`DA7`): ref. radius `32 u` -> `~159.7 u`, mass `3600`
 * - `t = 0.55` (`DA2 Sirius B`): ref. radius `20 u` -> `~123.3 u`, mass `5600`
 * - `t = 1` (`DA1`): ref. radius `12 u` -> `99.0 u`, mass `8800`
 * Hazard and collection reaches are altitude-translated provisional study curves.
 */
export function whiteDwarfProfile(rawT: number): WhiteDwarfProfile {
  const t = clamp01(rawT);

  // Smooth C-infinity quadratic curves fitting (0, 32), (0.55, 20), (1, 12)
  // and (0, 3600), (0.55, 5600), (1, 8800).
  const referenceRadius = 32 - (2380 / 99) * t + (400 / 99) * t * t;
  const mass = 3600 + (170800 / 99) * t + (344000 / 99) * t * t;

  const radius =
    D_RADIUS_MIN +
    ((referenceRadius - 12) / (32 - 12)) * (D_RADIUS_MAX - D_RADIUS_MIN);
  const radiusDelta = radius - referenceRadius;

  const gravityReach = massWellReach(
    mass,
    GRAVITY_TUNING.cutoff,
    GRAVITY_TUNING.falloff,
    radiusDelta,
  );
  const surfacePull = massWellPull(
    referenceRadius,
    mass,
    GRAVITY_TUNING.falloff,
  );

  // Altitude-translated provisional study reaches: collection shrinks gently
  // with emitting area, while temperature-driven hazard overtakes it.
  const collectionReach = 240 - 60 * t + radiusDelta;
  const hazardReach = 120 + 90 * t + radiusDelta;

  const temperatureK =
    t <= SIRIUS_B_T
      ? 7500 + (17500 * t) / SIRIUS_B_T
      : 25000 + (20000 * (t - SIRIUS_B_T)) / (1 - SIRIUS_B_T);

  const daPosition =
    t <= SIRIUS_B_T
      ? 7 - 5 * (t / SIRIUS_B_T)
      : 2 - (t - SIRIUS_B_T) / (1 - SIRIUS_B_T);
  const daNumber = Math.max(1, Math.min(7, Math.round(daPosition)));
  const denomination = `DA${daNumber}`;
  const isSiriusB = Math.abs(t - SIRIUS_B_T) < 0.005;

  return {
    t,
    denomination,
    label: isSiriusB ? "DA2 · Sirius B" : denomination,
    temperatureK: Math.round(temperatureK),
    radius,
    referenceRadius,
    radiusDelta,
    mass,
    gravityReach,
    surfacePull,
    hazardReach,
    collectionReach,
    palette: whiteDwarfPalette(t),
  };
}

export type DebrisDensity = "off" | "sparse" | "dense";

export interface DebrisVertex {
  x: number;
  y: number;
}

export interface DebrisShard {
  orbitRadius: number;
  angle0: number;
  /** Keplerian angular speed in rad/s (`omega proportional to r^-1.5`). */
  omega: number;
  radius: number;
  tumble0: number;
  tumbleSpeed: number;
  metallic: boolean;
  bodyColor: string;
  vertices: readonly DebrisVertex[];
}

/** Keplerian constant giving ~0.35 rad/s at r = 150 u. */
const KEPLER_K = 650;

const SHARD_BODY_TONES = ["#242934", "#2c323f", "#343b49", "#1e232d"] as const;

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildShardPolygon(
  rand: () => number,
  vertexCount: number,
): readonly DebrisVertex[] {
  const vertices: DebrisVertex[] = [];
  for (let i = 0; i < vertexCount; i++) {
    const baseAngle = (i / vertexCount) * Math.PI * 2;
    const jitter = (rand() - 0.5) * ((Math.PI * 2) / vertexCount) * 0.42;
    const radial = 0.62 + rand() * 0.45;
    vertices.push({
      x: Math.cos(baseAngle + jitter) * radial,
      y: Math.sin(baseAngle + jitter) * radial,
    });
  }
  return vertices;
}

/**
 * Generates deterministic orbiting rocky/metallic debris shards in broken
 * Keplerian arcs outside the star surface (`omega proportional to r^-1.5`).
 */
export function createDebrisBelt(
  density: DebrisDensity,
  starRadius: number,
): DebrisShard[] {
  if (density === "off") return [];

  const count = density === "sparse" ? 26 : 64;
  const minOrbit = starRadius + 28;
  const maxOrbit = starRadius + 150;
  const rand = mulberry32(density === "sparse" ? 0x51a07c29 : 0x8f34d211);

  // Clustered arc centres leave deliberate open lanes rather than a uniform ring.
  const arcCenters =
    density === "sparse" ? [0.45, 2.35, 4.45] : [0.3, 1.55, 2.8, 4.15, 5.4];
  const arcSpread = density === "sparse" ? 0.62 : 0.44;

  const shards: DebrisShard[] = [];
  for (let i = 0; i < count; i++) {
    const arcCenter = arcCenters[i % arcCenters.length];
    const angleOffset = (rand() + rand() - 1) * arcSpread;
    const angle0 = (arcCenter + angleOffset + Math.PI * 2) % (Math.PI * 2);

    // Concentrate slightly more shards in two radial sub-streams.
    const bandChoice = rand();
    const radialFraction =
      bandChoice < 0.55 ? rand() * 0.48 : 0.45 + rand() * 0.55;
    const orbitRadius = minOrbit + radialFraction * (maxOrbit - minOrbit);
    const omega = KEPLER_K * orbitRadius ** -1.5;

    const vertexCount = 5 + Math.floor(rand() * 3); // 5, 6, or 7 vertices
    const radius = 3.0 + rand() * 5.5; // 3.0 - 8.5 u
    const tumble0 = rand() * Math.PI * 2;
    const tumbleSpeed = (rand() < 0.5 ? -1 : 1) * (0.25 + rand() * 0.95);
    const metallic = rand() < 0.3;
    const bodyColor =
      SHARD_BODY_TONES[Math.floor(rand() * SHARD_BODY_TONES.length)];

    shards.push({
      orbitRadius,
      angle0,
      omega,
      radius,
      tumble0,
      tumbleSpeed,
      metallic,
      bodyColor,
      vertices: buildShardPolygon(rand, vertexCount),
    });
  }

  return shards;
}
