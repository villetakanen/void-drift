import { LEGACY_SHIP_SHADES as shade } from "@void-drift/design-system/canvas";
import type { PhysicalMount, ShipCommands } from "./physical";
import { WASP_STABILIZERS } from "./stabilizers";

type Point = readonly [number, number];
const convert = ([across, aft]: Point): Point => [-aft, across];

// Approved 06.9 hull facets in upright study coordinates (across, aft).
const planes: { points: Point[]; shade: number }[] = [
  {
    points: [
      [-1.95, -16.25],
      [0, -16.25],
      [0, -10.4],
      [-1.95, -6.5],
      [-3.9, -6.5],
    ],
    shade: 0,
  },
  {
    points: [
      [0, -16.25],
      [1.95, -16.25],
      [3.9, -6.5],
      [1.95, -6.5],
      [0, -10.4],
    ],
    shade: 2,
  },
  {
    points: [
      [-3.9, -6.5],
      [-8.775, 8.125],
      [-11.7, 4.225],
    ],
    shade: 3,
  },
  {
    points: [
      [3.9, -6.5],
      [11.7, 4.225],
      [8.775, 8.125],
    ],
    shade: 5,
  },
  {
    points: [
      [-3.9, -6.5],
      [-4.81, 6.565],
      [-6.175, 7.15],
      [-8.775, 8.125],
    ],
    shade: 2,
  },
  {
    points: [
      [3.9, -6.5],
      [8.775, 8.125],
      [6.175, 7.15],
      [4.81, 6.565],
    ],
    shade: 4,
  },
  {
    points: [
      [-3.9, -6.5],
      [-1.95, -6.5],
      [-1.95, -0.65],
      [-3.25, 5.85],
      [-4.81, 6.565],
    ],
    shade: 0,
  },
  {
    points: [
      [3.9, -6.5],
      [4.81, 6.565],
      [3.25, 5.85],
      [1.95, -0.65],
      [1.95, -6.5],
    ],
    shade: 2,
  },
  {
    points: [
      [-6.175, 7.15],
      [-4.81, 6.565],
      [-3.25, 5.85],
      [-2.6, 11.31],
      [-4.745, 12.22],
    ],
    shade: 2,
  },
  {
    points: [
      [6.175, 7.15],
      [4.745, 12.22],
      [2.6, 11.31],
      [3.25, 5.85],
      [4.81, 6.565],
    ],
    shade: 4,
  },
  {
    points: [
      [-1.95, -0.65],
      [-0.91, 15.925],
      [-2.145, 15.925],
      [-3.25, 5.85],
    ],
    shade: 0,
  },
  {
    points: [
      [1.95, -0.65],
      [3.25, 5.85],
      [2.145, 15.925],
      [0.91, 15.925],
    ],
    shade: 3,
  },
  {
    points: [
      [-1.95, -0.65],
      [0, 2.275],
      [0, 15.925],
      [-0.91, 15.925],
    ],
    shade: 1,
  },
  {
    points: [
      [0, 2.275],
      [1.95, -0.65],
      [0.91, 15.925],
      [0, 15.925],
    ],
    shade: 4,
  },
];

const shadeToPalette = [
  shade["95"],
  shade["70"],
  shade["50"],
  shade["30"],
  shade["10"],
  shade["01"],
] as const;

const cockpitPlanes: Point[][] = [
  [
    [0, -10.4],
    [-1.95, -6.5],
    [-1.95, -0.65],
    [0, 2.275],
  ],
  [
    [0, -10.4],
    [1.95, -6.5],
    [1.95, -0.65],
    [0, 2.275],
  ],
];

/** Accepted 06.9 LHI Wasp hull, mounts, and 4-slit stabilizer geometry (+x forward). */
export const WASP = {
  facets: [
    ...planes.map((plane) => ({
      points: plane.points.map(convert),
      color: shadeToPalette[plane.shade],
    })),
    ...cockpitPlanes.map((points) => ({
      points: points.map(convert),
      color: "#000000",
    })),
  ],
  // Nose at +16.25 WU, stern at -15.925 WU.
  length: 16.25,
  fullLength: 32.175,
  width: 23.4,
  mass: 60,
  turnResponse: 1,
  sideX: -11.375,
  arm: 0,
  angle: 0,
  hullMounts: [
    [0.975, -7.8],
    [0.975, 7.8],
  ] as const,
  engineMount: [-11.375, 0] as const,
  stabilizers: {
    front: {
      ...WASP_STABILIZERS.pairs[0],
      angle: 8.5,
      lever:
        WASP_STABILIZERS.pairs[0].x * WASP_STABILIZERS.pairs[0].fy -
        WASP_STABILIZERS.pairs[0].y * WASP_STABILIZERS.pairs[0].fx,
    },
    rear: {
      ...WASP_STABILIZERS.pairs[1],
      angle: -10,
      lever:
        -WASP_STABILIZERS.pairs[1].x * WASP_STABILIZERS.pairs[1].fy +
        WASP_STABILIZERS.pairs[1].y * WASP_STABILIZERS.pairs[1].fx,
    },
    coupledLever: WASP_STABILIZERS.pairs.reduce(
      (sum, p) => sum + p.side * (p.x * p.fy - p.forceYSide * p.y * p.fx),
      0,
    ),
    inertiaPerMass: WASP_STABILIZERS.inertiaPerMass,
  },
} as const;

/** Physical mount and command data, separate from Mode A's fitting choices. */
export const WASP_MOUNTS = [
  {
    id: "hull-left",
    position: WASP.hullMounts[0],
    angle: 0,
    accepts: ["weapon", "support"],
    required: false,
    layer: "beneath",
  },
  {
    id: "hull-right",
    position: WASP.hullMounts[1],
    angle: 0,
    accepts: ["weapon", "support"],
    required: false,
    layer: "beneath",
  },
  {
    id: "engine",
    position: WASP.engineMount,
    angle: 0,
    accepts: ["engine"],
    required: true,
    layer: "above",
  },
] as const satisfies readonly PhysicalMount[];
export const WASP_COMMANDS = {
  engine: "both",
  turn: "exclusive",
} as const satisfies ShipCommands;
export const WASP_CHASSIS = {
  ...WASP,
  stabilizers: WASP_STABILIZERS,
  baseSpeed: 420,
  mounts: WASP_MOUNTS,
  commands: WASP_COMMANDS,
  slotLinkLines: {},
} as const;
export const WASP_DRAWING = { facets: WASP.facets } as const;
