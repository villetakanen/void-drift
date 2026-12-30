import { LEGACY_SHIP_SHADES as shade } from "@void-drift/core";

type Point = readonly [number, number];
const convert = ([across, aft]: Point): Point => [-aft, across];
const planes: { points: Point[]; color: string }[] = [
  {
    points: [
      [0, -14.95],
      [13.65, 15.6],
      [7.15, 9.1],
      [5.2, 2.6],
      [3.25, 5.85],
      [3.25, 13],
      [0, 18.85],
      [-3.25, 13],
      [-3.25, 5.85],
      [-5.2, 2.6],
      [-7.15, 9.1],
      [-13.65, 15.6],
    ],
    color: shade["01"],
  },
  {
    points: [
      [0, -14.95],
      [-13.65, 15.6],
      [-7.15, 9.1],
      [-5.2, 2.6],
      [0, -2.6],
    ],
    color: shade["70"],
  },
  {
    points: [
      [0, -14.95],
      [13.65, 15.6],
      [7.15, 9.1],
      [5.2, 2.6],
      [0, -2.6],
    ],
    color: shade["10"],
  },
  {
    points: [
      [0, -14.95],
      [-2.6, -3.25],
      [-3.25, 13],
      [0, 18.85],
    ],
    color: shade["95"],
  },
  {
    points: [
      [0, -14.95],
      [2.6, -3.25],
      [3.25, 13],
      [0, 18.85],
    ],
    color: shade["50"],
  },
  {
    points: [
      [-13.65, 15.6],
      [-3.9, -5.85],
      [-7.15, 9.1],
    ],
    color: shade["30"],
  },
];

/** Accepted 02.5 / 06 Trident and 02.6 screenshot layout, local +x forward. */
export const SCOUT = {
  facets: planes.map((plane) => ({
    points: plane.points.map(convert),
    color: plane.color,
  })),
  cockpit: { x: 13.65, y: 0, radius: 3.9, collarRadius: 4.42 },
  // Forward extent including the cockpit collar, used as the existing turning proxy.
  length: 18.07,
  width: 13.65,
  mass: 60,
  turnResponse: 1,
  sideX: 6.825,
  arm: 3.9,
  angle: 49,
  // Reconstructed from the approved screenshot; preserve the accepted axial packing.
  hullX: 0.65,
  aftX: -7.475,
} as const;
