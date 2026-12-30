import { LEGACY_SHIP_SHADES as shade } from "@void-drift/core";

type Point = readonly [number, number];
const convert = ([across, aft]: Point): Point => [-aft, across];
const outline: Point[] = [
  [-1.95, -32.5],
  [1.95, -32.5],
  [7.8, -17.55],
  [9.1, 4.55],
  [13.65, 12.35],
  [12.35, 27.3],
  [-12.35, 27.3],
  [-13.65, 12.35],
  [-9.1, 4.55],
  [-7.8, -17.55],
];
/** Approved Long bevel 08, converted from the study's bow-up coordinates. */
export const CRUISER = {
  length: 33.15,
  arm: 7.8,
  sideX: 14.625,
  angle: 39,
  hullMounts: [29.575, 0.325, -8.125],
  aftMounts: [
    [-24.05, -7.15],
    [-19.825, 0],
    [-24.05, 7.15],
  ] as const,
  facets: [
    ...outline.map((p, i) => {
      const n = outline[(i + 1) % outline.length];
      return {
        points: ([[0, -3.25], p, n] as Point[]).map(convert),
        color: ((p[0] + n[0]) / 2 < 0
          ? [shade["95"], shade["70"], shade["30"]]
          : [shade["01"], shade["10"], shade["50"]])[i % 3],
      };
    }),
    ...[
      {
        points: [
          [-1.95, -32.5],
          [-3.25, -16.9],
          [-3.9, 9.1],
          [-9.1, 23.4],
          [-12.35, 27.3],
          [-9.1, 4.55],
          [-7.8, -17.55],
        ],
        color: shade["70"],
      },
      {
        points: [
          [1.95, -32.5],
          [7.8, -17.55],
          [9.1, 4.55],
          [12.35, 27.3],
          [9.1, 23.4],
          [3.9, 9.1],
          [3.25, -16.9],
        ],
        color: shade["01"],
      },
      {
        points: [
          [0, -26],
          [3.9, -16.9],
          [4.55, 11.05],
          [0, 19.5],
          [-4.55, 11.05],
          [-3.9, -16.9],
        ],
        color: shade["95"],
      },
      {
        points: [
          [0, -26],
          [3.9, -16.9],
          [4.55, 11.05],
          [0, 19.5],
          [0, -16.25],
        ],
        color: shade["50"],
      },
      {
        points: [
          [-4.55, -23.4],
          [-0.65, -25.35],
          [-0.65, -20.15],
          [-3.25, -19.5],
        ],
        color: "#000000",
      },
      {
        points: [
          [0.65, -25.35],
          [4.55, -23.4],
          [3.25, -19.5],
          [0.65, -20.15],
        ],
        color: "#000000",
      },
    ].map((f) => ({
      ...f,
      points: f.points.map((p) => convert(p as [number, number])),
    })),
  ],
  notch: (
    [
      [-3.25, 20.15],
      [3.25, 20.15],
      [3.9, 28.6],
      [-3.9, 28.6],
    ] as Point[]
  ).map(convert),
};
