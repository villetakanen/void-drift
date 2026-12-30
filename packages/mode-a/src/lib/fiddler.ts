import { FIDDLER_STABILIZERS } from "@void-drift/core";
import { FIDDLER_DRAFT_FACES, fiddlerDraftPoint } from "./fiddler-form";
import { WASP } from "./wasp";

type Point = readonly [number, number];
export interface FiddlerWindow {
  x: number;
  y: number;
  scale: number;
}
export const FIDDLER_WINDOW = { x: 0, y: 0.325, scale: 1 } as const;
const [left, right] = WASP.facets.slice(-2);
const xs = [...left.points, ...right.points].map((p) => p[0]);
const mid = (Math.max(...xs) + Math.min(...xs)) / 2;
export const FIDDLER_WINDOW_OUTLINE: readonly Point[] = [
  ...right.points,
  left.points[2],
  left.points[1],
].map(([x, y]) => [y, mid - x]);
export function fiddlerWindowOutline(window: FiddlerWindow): readonly Point[] {
  return FIDDLER_WINDOW_OUTLINE.map(([x, y]) => [
    x * window.scale + window.x,
    y * window.scale + window.y,
  ]);
}
/** Upright study faces, also consumed by the integrated hull. */
export function fiddlerUprightFaces(window: FiddlerWindow = FIDDLER_WINDOW) {
  const glass = fiddlerWindowOutline(window);
  const oldGlass = FIDDLER_DRAFT_FACES[FIDDLER_DRAFT_FACES.length - 1].points;
  const replacements = new Map<string, Point>(
    oldGlass.map((p, i) => [p.join(","), glass[i]]),
  );
  for (const [key, endpoint] of [
    ["187,357", 5],
    ["203,357", 1],
  ] as const) {
    const t = 17 / 50;
    replacements.set(key, [
      glass[0][0] + (glass[endpoint][0] - glass[0][0]) * t,
      glass[0][1] + (glass[endpoint][1] - glass[0][1]) * t,
    ]);
  }
  return FIDDLER_DRAFT_FACES.map((face) => ({
    ...face,
    points: face.points.map(
      (p) => replacements.get(p.join(",")) ?? fiddlerDraftPoint(p, 1.35),
    ),
  }));
}
const facets = fiddlerUprightFaces().map((face) => ({
  ...face,
  points: face.points.map(([x, y]): Point => [-y, x]),
}));
const points = facets.flatMap((face) => face.points);
const nose = Math.max(...points.map((p) => p[0]));
const stern = Math.min(...points.map((p) => p[0]));
const width = 2 * Math.max(...points.map((p) => Math.abs(p[1])));
/** Ship 05, accepted for flight trials 2026-11-03. Coordinates are +x forward. */
export const FIDDLER = {
  facets,
  mass: 187,
  length: nose,
  fullLength: nose - stern,
  width,
  arm: 15.275,
  sideX: -0.65,
  angle: 0,
  turnResponse: 1,
  rootEngines: [
    [-0.65, -15.275],
    [-0.65, 15.275],
  ] as const,
  rearEngines: [
    [-25.35, -5.2],
    [-25.35, 5.2],
  ] as const,
  hullMounts: [
    [33.8, -10.075],
    [33.8, 10.075],
    [18.85, -10.075],
    [18.85, 10.075],
    [-13, 0],
  ] as const,
  stabilizers: {
    front: { ...FIDDLER_STABILIZERS.pairs[0], angle: 8.5 },
    rear: { ...FIDDLER_STABILIZERS.pairs[1], angle: -16.5 },
    coupledLever: FIDDLER_STABILIZERS.pairs.reduce(
      (sum, p) => sum + p.side * (p.x * p.fy - p.forceYSide * p.y * p.fx),
      0,
    ),
    inertiaPerMass: FIDDLER_STABILIZERS.inertiaPerMass,
  },
} as const;
