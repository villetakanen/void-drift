import { LEGACY_SHIP_SHADES as shade } from "@void-drift/design-system/canvas";
import type { PhysicalMount, ShipCommands } from "./physical";
import { WASP_STABILIZERS } from "./stabilizers";

type Point = readonly [number, number];
const convert = ([across, aft]: Point): Point => [-aft, across];

// Approved 06.9 hull facets in upright study coordinates (across, aft).
const planes: { points: Point[]; shade: number }[] = [
  {
    points: [
      [-3, -25],
      [0, -25],
      [0, -16],
      [-3, -10],
      [-6, -10],
    ],
    shade: 0,
  },
  {
    points: [
      [0, -25],
      [3, -25],
      [6, -10],
      [3, -10],
      [0, -16],
    ],
    shade: 2,
  },
  {
    points: [
      [-6, -10],
      [-13.5, 12.5],
      [-18, 6.5],
    ],
    shade: 3,
  },
  {
    points: [
      [6, -10],
      [18, 6.5],
      [13.5, 12.5],
    ],
    shade: 5,
  },
  {
    points: [
      [-6, -10],
      [-7.4, 10.1],
      [-9.5, 11],
      [-13.5, 12.5],
    ],
    shade: 2,
  },
  {
    points: [
      [6, -10],
      [13.5, 12.5],
      [9.5, 11],
      [7.4, 10.1],
    ],
    shade: 4,
  },
  {
    points: [
      [-6, -10],
      [-3, -10],
      [-3, -1],
      [-5, 9],
      [-7.4, 10.1],
    ],
    shade: 0,
  },
  {
    points: [
      [6, -10],
      [7.4, 10.1],
      [5, 9],
      [3, -1],
      [3, -10],
    ],
    shade: 2,
  },
  {
    points: [
      [-9.5, 11],
      [-7.4, 10.1],
      [-5, 9],
      [-4, 17.4],
      [-7.3, 18.8],
    ],
    shade: 2,
  },
  {
    points: [
      [9.5, 11],
      [7.3, 18.8],
      [4, 17.4],
      [5, 9],
      [7.4, 10.1],
    ],
    shade: 4,
  },
  {
    points: [
      [-3, -1],
      [-1.4, 24.5],
      [-3.3, 24.5],
      [-5, 9],
    ],
    shade: 0,
  },
  {
    points: [
      [3, -1],
      [5, 9],
      [3.3, 24.5],
      [1.4, 24.5],
    ],
    shade: 3,
  },
  {
    points: [
      [-3, -1],
      [0, 3.5],
      [0, 24.5],
      [-1.4, 24.5],
    ],
    shade: 1,
  },
  {
    points: [
      [0, 3.5],
      [3, -1],
      [1.4, 24.5],
      [0, 24.5],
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
    [0, -16],
    [-3, -10],
    [-3, -1],
    [0, 3.5],
  ],
  [
    [0, -16],
    [3, -10],
    [3, -1],
    [0, 3.5],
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
  // Nose at +25, stern at -24.5 (total axial span 49.5); wingspan 36 (-18 to +18).
  length: 25,
  fullLength: 49.5,
  width: 36,
  mass: 60,
  turnResponse: 1,
  sideX: -17.5,
  arm: 0,
  angle: 0,
  hullMounts: [
    [1.5, -12],
    [1.5, 12],
  ] as const,
  engineMount: [-17.5, 0] as const,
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
