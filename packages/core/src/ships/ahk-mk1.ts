import {
  type FacetRamp,
  type FacetStop,
  facetRampColor,
} from "@void-drift/design-system/canvas";

/** Half the hull's drawn width, in local units; the drawing scales itself to it. */
const HULL_WIDTH = 20;

/**
 * The ShipCAD draft of 6 December 2026, read from its SVG export: panels in
 * drawing order, in CAD coordinates (bow towards -y, starboard towards +x).
 * Each face names a facet shade ramp and a stop on it; the colour comes from
 * the design system. The draft's colormaps are recoloured by the Mk.1 study:
 * the weapon mesh uses the `weapon` ramp and the ship meshes use `adv-mk2`.
 */
const DRAFT = {
  width: 56.5,
  bow: -30.5,
  stern: 31.5,
  meshes: [
    {
      name: "Mesh 3",
      faces: [
        {
          ramp: "weapon",
          stop: "60",
          tris: [[-9.75, -11.25, -25.25, 22.25, -28.25, 19.25]],
        },
        {
          ramp: "weapon",
          stop: "20",
          tris: [[9.75, -11.25, 28.25, 19.25, 25.25, 22.25]],
        },
        {
          ramp: "weapon",
          stop: "30",
          tris: [[-25.25, 22.25, -5.5, 26.5, -10.75, 31.5]],
        },
        {
          ramp: "weapon",
          stop: "50",
          tris: [[25.25, 22.25, 10.75, 31.5, 5.5, 26.5]],
        },
        {
          ramp: "weapon",
          stop: "30",
          tris: [[-9.75, -11.25, -5.5, 26.5, -25.25, 22.25]],
        },
        {
          ramp: "weapon",
          stop: "50",
          tris: [[9.75, -11.25, 25.25, 22.25, 5.5, 26.5]],
        },
      ],
    },
    {
      name: "X",
      faces: [
        {
          ramp: "adv-mk2",
          stop: "70",
          tris: [
            [0.0, -30.5, -10.25, -4.25, -11.25, -11.0],
            [-11.25, -11.0, -3.75, -29.75, 0.0, -30.5],
          ],
        },
        {
          ramp: "adv-mk2",
          stop: "50",
          tris: [
            [0.0, -30.5, 11.25, -11.0, 10.25, -4.25],
            [11.25, -11.0, 0.0, -30.5, 3.75, -29.75],
          ],
        },
        {
          ramp: "adv-mk2",
          stop: "50",
          tris: [
            [-12.75, 1.5, -26.25, 26.5, -16.5, 2.0],
            [-22.0, 23.75, -26.25, 26.5, -12.75, 1.5],
            [-26.25, 26.5, -22.0, 23.75, -16.75, 30.5],
            [-22.0, 23.75, -13.0, 27.5, -16.75, 30.5],
          ],
        },
        {
          ramp: "adv-mk2",
          stop: "60",
          tris: [
            [12.75, 1.5, 16.5, 2.0, 26.25, 26.5],
            [26.25, 26.5, 22.0, 23.75, 12.75, 1.5],
            [26.25, 26.5, 16.75, 30.5, 22.0, 23.75],
            [22.0, 23.75, 16.75, 30.5, 13.0, 27.5],
          ],
        },
        {
          ramp: "adv-mk2",
          stop: "70",
          tris: [[-12.75, 1.5, -10.25, -4.25, -6.25, -2.75]],
        },
        {
          ramp: "adv-mk2",
          stop: "30",
          tris: [[12.75, 1.5, 6.25, -2.75, 10.25, -4.25]],
        },
        {
          ramp: "adv-mk2",
          stop: "80",
          tris: [[-6.25, -2.75, -10.25, -4.25, 0.0, -30.5]],
        },
        {
          ramp: "adv-mk2",
          stop: "40",
          tris: [[6.25, -2.75, 0.0, -30.5, 10.25, -4.25]],
        },
        {
          ramp: "adv-mk2",
          stop: "40",
          tris: [[-13.25, 20.0, -13.0, 27.5, -22.0, 23.75]],
        },
        {
          ramp: "adv-mk2",
          stop: "20",
          tris: [[13.25, 20.0, 22.0, 23.75, 13.0, 27.5]],
        },
        {
          ramp: "adv-mk2",
          stop: "40",
          tris: [
            [-13.25, 20.0, 0.0, 25.75, -13.0, 27.5],
            [0.0, 25.75, 0.0, 28.75, -13.0, 27.5],
          ],
        },
        {
          ramp: "adv-mk2",
          stop: "20",
          tris: [
            [13.25, 20.0, 13.0, 27.5, 0.0, 25.75],
            [0.0, 25.75, 13.0, 27.5, 0.0, 28.75],
          ],
        },
        {
          ramp: "adv-mk2",
          stop: "60",
          tris: [[-6.25, -2.75, 0.0, -30.5, 6.25, -2.75]],
        },
        {
          ramp: "adv-mk2",
          stop: "60",
          tris: [
            [-6.25, -2.75, 6.25, -2.75, 0.0, 10.25],
            [0.0, 10.25, 13.25, 20.0, 0.0, 25.75],
            [0.0, 10.25, 0.0, 25.75, -13.25, 20.0],
            [13.25, 20.0, 0.0, 10.25, 6.25, -2.75],
            [-13.25, 20.0, -6.25, -2.75, 0.0, 10.25],
          ],
        },
        {
          ramp: "adv-mk2",
          stop: "30",
          tris: [
            [12.75, 1.5, 22.0, 23.75, 13.25, 20.0],
            [6.25, -2.75, 12.75, 1.5, 13.25, 20.0],
          ],
        },
        {
          ramp: "adv-mk2",
          stop: "80",
          tris: [
            [-12.75, 1.5, -13.25, 20.0, -22.0, 23.75],
            [-6.25, -2.75, -13.25, 20.0, -12.75, 1.5],
          ],
        },
      ],
    },
    {
      name: "Mesh 2",
      faces: [
        {
          ramp: "adv-mk2",
          stop: "60",
          tris: [[-6.25, -2.75, -1.5, -23.5, -2.75, -7.75]],
        },
        {
          ramp: "adv-mk2",
          stop: "60",
          tris: [[6.25, -2.75, 2.75, -7.75, 1.5, -23.5]],
        },
        {
          ramp: "adv-mk2",
          stop: "70",
          tris: [[0.0, -5.5, -2.75, -7.75, -1.5, -23.5]],
        },
        {
          ramp: "adv-mk2",
          stop: "30",
          tris: [[0.0, -5.5, 1.5, -23.5, 2.75, -7.75]],
        },
        {
          ramp: "adv-mk2",
          stop: "60",
          tris: [[-1.5, -23.5, 1.5, -23.5, 0.0, -5.5]],
        },
        {
          ramp: "adv-mk2",
          stop: "60",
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
      faces: [
        {
          ramp: "weapon",
          stop: "60",
          tris: [[-11.25, 19.25, -5.5, -1.75, -2.25, 8.0]],
        },
        {
          ramp: "weapon",
          stop: "20",
          tris: [[11.25, 19.25, 2.25, 8.0, 5.5, -1.75]],
        },
        {
          ramp: "weapon",
          stop: "40",
          tris: [[-2.25, 8.0, -4.5, 22.0, -11.25, 19.25]],
        },
        {
          ramp: "weapon",
          stop: "30",
          tris: [[2.25, 8.0, 11.25, 19.25, 4.5, 22.0]],
        },
      ],
    },
  ],
} as const satisfies {
  width: number;
  bow: number;
  stern: number;
  meshes: readonly {
    name: string;
    faces: readonly {
      ramp: FacetRamp;
      stop: FacetStop;
      tris: readonly (readonly number[])[];
    }[];
  }[];
};

// Transform the CAD triangles once into the ship-local geometry (+x forward)
// used for painting and collision.
const scale = (2 * HULL_WIDTH) / DRAFT.width;
const mid = (DRAFT.bow + DRAFT.stern) / 2;

/** A/H-K Mk.1 artwork in local units (+x forward), independent of a playable build. */
export const AHK_MK1_DRAWING = {
  width: HULL_WIDTH,
  facets: DRAFT.meshes.flatMap((mesh) =>
    mesh.faces.flatMap((face) =>
      face.tris.map((tri) => ({
        ramp: face.ramp,
        stop: face.stop,
        color: facetRampColor(face.ramp, face.stop),
        points: [0, 2, 4].map((i): readonly [number, number] => [
          (mid - tri[i + 1]) * scale,
          tri[i] * scale,
        ]),
      })),
    ),
  ),
};
