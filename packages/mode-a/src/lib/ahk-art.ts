import { FIGHTER } from "./fighter";

/**
 * The ShipCAD draft of 6 December 2026, read from its SVG export: panels in
 * drawing order, in CAD coordinates (bow towards -y, starboard towards +x).
 * `stop` indexes the mesh colormap's facet shade ramp, darkest first.
 */
const DRAFT = {
  width: 56.5,
  bow: -30.5,
  stern: 31.5,
  meshes: [
    {
      name: "Mesh 3",
      colormap: "weapon",
      faces: [
        { stop: 7, tris: [[-9.75, -11.25, -25.25, 22.25, -28.25, 19.25]] },
        { stop: 3, tris: [[9.75, -11.25, 28.25, 19.25, 25.25, 22.25]] },
        { stop: 4, tris: [[-25.25, 22.25, -5.5, 26.5, -10.75, 31.5]] },
        { stop: 6, tris: [[25.25, 22.25, 10.75, 31.5, 5.5, 26.5]] },
        { stop: 4, tris: [[-9.75, -11.25, -5.5, 26.5, -25.25, 22.25]] },
        { stop: 6, tris: [[9.75, -11.25, 25.25, 22.25, 5.5, 26.5]] },
      ],
    },
    {
      name: "X",
      colormap: "ship",
      faces: [
        {
          stop: 6,
          tris: [
            [0.0, -30.5, -10.25, -4.25, -11.25, -11.0],
            [-11.25, -11.0, -3.75, -29.75, 0.0, -30.5],
          ],
        },
        {
          stop: 4,
          tris: [
            [0.0, -30.5, 11.25, -11.0, 10.25, -4.25],
            [11.25, -11.0, 0.0, -30.5, 3.75, -29.75],
          ],
        },
        {
          stop: 4,
          tris: [
            [-12.75, 1.5, -26.25, 26.5, -16.5, 2.0],
            [-22.0, 23.75, -26.25, 26.5, -12.75, 1.5],
            [-26.25, 26.5, -22.0, 23.75, -16.75, 30.5],
            [-22.0, 23.75, -13.0, 27.5, -16.75, 30.5],
          ],
        },
        {
          stop: 5,
          tris: [
            [12.75, 1.5, 16.5, 2.0, 26.25, 26.5],
            [26.25, 26.5, 22.0, 23.75, 12.75, 1.5],
            [26.25, 26.5, 16.75, 30.5, 22.0, 23.75],
            [22.0, 23.75, 16.75, 30.5, 13.0, 27.5],
          ],
        },
        { stop: 6, tris: [[-12.75, 1.5, -10.25, -4.25, -6.25, -2.75]] },
        { stop: 2, tris: [[12.75, 1.5, 6.25, -2.75, 10.25, -4.25]] },
        { stop: 7, tris: [[-6.25, -2.75, -10.25, -4.25, 0.0, -30.5]] },
        { stop: 3, tris: [[6.25, -2.75, 0.0, -30.5, 10.25, -4.25]] },
        { stop: 3, tris: [[-13.25, 20.0, -13.0, 27.5, -22.0, 23.75]] },
        { stop: 1, tris: [[13.25, 20.0, 22.0, 23.75, 13.0, 27.5]] },
        {
          stop: 3,
          tris: [
            [-13.25, 20.0, 0.0, 25.75, -13.0, 27.5],
            [0.0, 25.75, 0.0, 28.75, -13.0, 27.5],
          ],
        },
        {
          stop: 1,
          tris: [
            [13.25, 20.0, 13.0, 27.5, 0.0, 25.75],
            [0.0, 25.75, 13.0, 27.5, 0.0, 28.75],
          ],
        },
        { stop: 5, tris: [[-6.25, -2.75, 0.0, -30.5, 6.25, -2.75]] },
        {
          stop: 5,
          tris: [
            [-6.25, -2.75, 6.25, -2.75, 0.0, 10.25],
            [0.0, 10.25, 13.25, 20.0, 0.0, 25.75],
            [0.0, 10.25, 0.0, 25.75, -13.25, 20.0],
            [13.25, 20.0, 0.0, 10.25, 6.25, -2.75],
            [-13.25, 20.0, -6.25, -2.75, 0.0, 10.25],
          ],
        },
        {
          stop: 2,
          tris: [
            [12.75, 1.5, 22.0, 23.75, 13.25, 20.0],
            [6.25, -2.75, 12.75, 1.5, 13.25, 20.0],
          ],
        },
        {
          stop: 7,
          tris: [
            [-12.75, 1.5, -13.25, 20.0, -22.0, 23.75],
            [-6.25, -2.75, -13.25, 20.0, -12.75, 1.5],
          ],
        },
      ],
    },
    {
      name: "Mesh 2",
      colormap: "ship",
      faces: [
        { stop: 5, tris: [[-6.25, -2.75, -1.5, -23.5, -2.75, -7.75]] },
        { stop: 5, tris: [[6.25, -2.75, 2.75, -7.75, 1.5, -23.5]] },
        { stop: 6, tris: [[0.0, -5.5, -2.75, -7.75, -1.5, -23.5]] },
        { stop: 2, tris: [[0.0, -5.5, 1.5, -23.5, 2.75, -7.75]] },
        { stop: 5, tris: [[-1.5, -23.5, 1.5, -23.5, 0.0, -5.5]] },
        {
          stop: 5,
          tris: [
            [-1.5, -23.5, -3.75, -29.75, 0.0, -30.5],
            [1.5, -23.5, 0.0, -30.5, 3.75, -29.75],
            [-1.5, -23.5, 0.0, -30.5, 1.5, -23.5],
          ],
        },
      ],
    },
    {
      name: "Mesh 4",
      colormap: "weapon",
      faces: [
        { stop: 7, tris: [[-11.25, 19.25, -5.5, -1.75, -2.25, 8.0]] },
        { stop: 3, tris: [[11.25, 19.25, 2.25, 8.0, 5.5, -1.75]] },
        { stop: 5, tris: [[-2.25, 8.0, -4.5, 22.0, -11.25, 19.25]] },
        { stop: 4, tris: [[2.25, 8.0, 11.25, 19.25, 4.5, 22.0]] },
      ],
    },
  ],
} as const;

// Transform the adopted CAD triangles once into the ship-local geometry used
// for painting and collision. The ramp stops are the selected 02.5 treatment.
const scale = (2 * FIGHTER.width) / DRAFT.width;
const mid = (DRAFT.bow + DRAFT.stern) / 2;
// Snapshot the shared facet ramp values; mode-a cannot import the design-system package.
const ramps: Record<string, readonly string[]> = {
  weapon: [
    "lch(7.5% 4.0 258.0)",
    "lch(11.1% 4.2 258.3)",
    "lch(14.8% 4.3 258.6)",
    "lch(18.5% 4.5 258.9)",
    "lch(22.1% 4.6 259.2)",
    "lch(25.8% 4.8 259.5)",
    "lch(29.4% 4.9 259.8)",
    "lch(33.0% 5.0 260.1)",
    "lch(36.7% 5.2 260.4)",
    "lch(40.4% 5.3 260.7)",
    "lch(44.0% 5.5 261.0)",
  ],
  "adv-mk2": [
    "oklch(5% 0.015 304)",
    "oklch(14% 0.034 294)",
    "oklch(23% 0.054 284)",
    "oklch(32% 0.072 272)",
    "oklch(41% 0.085 260)",
    "oklch(50% 0.090 248)",
    "oklch(59% 0.078 226)",
    "oklch(68% 0.068 195)",
    "oklch(77% 0.062 162)",
    "oklch(86% 0.050 125)",
    "oklch(95% 0.032 98)",
  ],
};
export const AHK_FACETS = DRAFT.meshes.flatMap((mesh) =>
  mesh.faces.flatMap((face) =>
    face.tris.map((tri) => ({
      color:
        ramps[mesh.colormap === "weapon" ? "weapon" : "adv-mk2"][
          Math.min(10, face.stop + (mesh.colormap === "weapon" ? 0 : 2))
        ],
      points: [0, 2, 4].map((i): readonly [number, number] => [
        (mid - tri[i + 1]) * scale,
        tri[i] * scale,
      ]),
    })),
  ),
);
