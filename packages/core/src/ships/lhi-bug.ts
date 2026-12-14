import type { PhysicalMount, ShipCommands } from "./physical";
import { WASP_STABILIZERS } from "./stabilizers";

// The approved SVG is bow-up: (across, aft). The pivot is 2.75 forward
// of its origin. All exported facets and mounts use +x forward about that pivot.
type Point = readonly [number, number];
const facet = (color: string, points: readonly Point[]) => ({
  color,
  points: points.map(([across, aft]) => [-aft - 2.75, across] as const),
});

/** Flat hull planes for Canvas; glass material can be painted over the black planes. */
export const LHI_BUG_DRAWING = {
  facets: [
    facet("#253f50", [
      [-6, -10],
      [-6, -6],
      [-10, -6],
    ]),
    facet("#1c3140", [
      [6, -10],
      [10, -6],
      [6, -6],
    ]),
    facet("#253f50", [
      [-10, -6],
      [-6, -6],
      [-6, 10],
    ]),
    facet("#162836", [
      [10, -6],
      [6, 10],
      [6, -6],
    ]),
    facet("#1c3140", [
      [-6, 10],
      [-10, 6],
      [-10, -6],
    ]),
    facet("#1c3140", [
      [6, 10],
      [10, -6],
      [10, 6],
    ]),
    facet("#365d79", [
      [-6, 10],
      [0, 3.5],
      [0, 10],
    ]),
    facet("#365d79", [
      [6, 10],
      [0, 10],
      [0, 3.5],
    ]),
    facet("#365d79", [
      [0, 3.5],
      [-6, 10],
      [-6, -6],
    ]),
    facet("#365d79", [
      [0, 3.5],
      [6, -6],
      [6, 10],
    ]),
    facet("#365d79", [
      [-3, -1],
      [-5, 9],
      [-3.75, 19.5],
      [0, 18.25],
      [3.75, 19.5],
      [5, 9],
      [3, -1],
    ]),
    facet("#83c7d0", [
      [-3, -1],
      [0, 3.5],
      [0, 18.25],
    ]),
    facet("#c8f4f0", [
      [-3, -1],
      [-5, 9],
      [0, 18.25],
    ]),
    facet("#437e99", [
      [3, -1],
      [5, 9],
      [0, 18.25],
    ]),
    facet("#83c7d0", [
      [-5, 9],
      [-3.75, 19.5],
      [0, 18.25],
    ]),
    facet("#264d6b", [
      [5, 9],
      [3.75, 19.5],
      [0, 18.25],
    ]),
    // Bow, unflared cockpit casing and full glass, from the Bug SVG.
    facet("#c8f4f0", [
      [-3, -25],
      [0, -25],
      [0, -16],
      [-3, -10],
      [-6, -10],
    ]),
    facet("#6193a9", [
      [0, -25],
      [3, -25],
      [6, -10],
      [3, -10],
      [0, -16],
    ]),
    facet("#c8f4f0", [
      [-6, -10],
      [-3, -10],
      [-3, -1],
      [-5, 9],
      [-7.4, 10.1],
    ]),
    facet("#6193a9", [
      [6, -10],
      [7.4, 10.1],
      [5, 9],
      [3, -1],
      [3, -10],
    ]),
    facet("#000000", [
      [0, -16],
      [-3, -10],
      [-3, -1],
      [0, 3.5],
    ]),
    facet("#000000", [
      [0, -16],
      [3, -10],
      [3, -1],
      [0, 3.5],
    ]),
  ],
} as const;

export const LHI_BUG_STABILIZERS = {
  ...WASP_STABILIZERS,
  inertiaPerMass: 198.35,
  pairs: WASP_STABILIZERS.pairs.map((pair) => ({ ...pair, x: pair.x - 2.75 })),
} as const;
export const LHI_BUG_MOUNTS = [
  {
    id: "middle",
    position: [-2.75, 0],
    angle: 0,
    accepts: ["weapon", "support"],
    required: false,
    layer: "beneath",
  },
  {
    id: "engine",
    position: [-15.75, 0],
    angle: 0,
    accepts: ["engine"],
    required: true,
    layer: "above",
  },
] as const satisfies readonly PhysicalMount[];
export const LHI_BUG_COMMANDS = {
  engine: "both",
  turn: "exclusive",
} as const satisfies ShipCommands;
export const LHI_BUG_CHASSIS = {
  mass: 54,
  baseSpeed: 427,
  turnResponse: 1,
  angle: 0,
  arm: 0,
  sideX: -15.75,
  length: 22.25,
  fullLength: 44.5,
  width: 20,
  // Already in flight units, unlike drawing-space mount coordinates.
  contactRadiusFlight: 16,
  stabilizers: LHI_BUG_STABILIZERS,
  mounts: LHI_BUG_MOUNTS,
  commands: LHI_BUG_COMMANDS,
  slotLinkLines: {},
} as const;
