import type { PhysicalMount, ShipCommands } from "./physical";
import { WASP_STABILIZERS } from "./stabilizers";

// The approved SVG is bow-up: (across, aft). The pivot is 1.7875 forward
// of its origin. All exported facets and mounts use +x forward about that pivot.
type Point = readonly [number, number];
const facet = (color: string, points: readonly Point[]) => ({
  color,
  points: points.map(([across, aft]) => [-aft - 1.7875, across] as const),
});

/** Flat hull planes for Canvas; glass material can be painted over the black planes. */
export const LHI_BUG_DRAWING = {
  facets: [
    facet("#253f50", [
      [-3.9, -6.5],
      [-3.9, -3.9],
      [-6.5, -3.9],
    ]),
    facet("#1c3140", [
      [3.9, -6.5],
      [6.5, -3.9],
      [3.9, -3.9],
    ]),
    facet("#253f50", [
      [-6.5, -3.9],
      [-3.9, -3.9],
      [-3.9, 6.5],
    ]),
    facet("#162836", [
      [6.5, -3.9],
      [3.9, 6.5],
      [3.9, -3.9],
    ]),
    facet("#1c3140", [
      [-3.9, 6.5],
      [-6.5, 3.9],
      [-6.5, -3.9],
    ]),
    facet("#1c3140", [
      [3.9, 6.5],
      [6.5, -3.9],
      [6.5, 3.9],
    ]),
    facet("#365d79", [
      [-3.9, 6.5],
      [0, 2.275],
      [0, 6.5],
    ]),
    facet("#365d79", [
      [3.9, 6.5],
      [0, 6.5],
      [0, 2.275],
    ]),
    facet("#365d79", [
      [0, 2.275],
      [-3.9, 6.5],
      [-3.9, -3.9],
    ]),
    facet("#365d79", [
      [0, 2.275],
      [3.9, -3.9],
      [3.9, 6.5],
    ]),
    facet("#365d79", [
      [-1.95, -0.65],
      [-3.25, 5.85],
      [-2.4375, 12.675],
      [0, 11.8625],
      [2.4375, 12.675],
      [3.25, 5.85],
      [1.95, -0.65],
    ]),
    facet("#83c7d0", [
      [-1.95, -0.65],
      [0, 2.275],
      [0, 11.8625],
    ]),
    facet("#c8f4f0", [
      [-1.95, -0.65],
      [-3.25, 5.85],
      [0, 11.8625],
    ]),
    facet("#437e99", [
      [1.95, -0.65],
      [3.25, 5.85],
      [0, 11.8625],
    ]),
    facet("#83c7d0", [
      [-3.25, 5.85],
      [-2.4375, 12.675],
      [0, 11.8625],
    ]),
    facet("#264d6b", [
      [3.25, 5.85],
      [2.4375, 12.675],
      [0, 11.8625],
    ]),
    // Bow, unflared cockpit casing and full glass, from the Bug SVG.
    facet("#c8f4f0", [
      [-1.95, -16.25],
      [0, -16.25],
      [0, -10.4],
      [-1.95, -6.5],
      [-3.9, -6.5],
    ]),
    facet("#6193a9", [
      [0, -16.25],
      [1.95, -16.25],
      [3.9, -6.5],
      [1.95, -6.5],
      [0, -10.4],
    ]),
    facet("#c8f4f0", [
      [-3.9, -6.5],
      [-1.95, -6.5],
      [-1.95, -0.65],
      [-3.25, 5.85],
      [-4.81, 6.565],
    ]),
    facet("#6193a9", [
      [3.9, -6.5],
      [4.81, 6.565],
      [3.25, 5.85],
      [1.95, -0.65],
      [1.95, -6.5],
    ]),
    facet("#000000", [
      [0, -10.4],
      [-1.95, -6.5],
      [-1.95, -0.65],
      [0, 2.275],
    ]),
    facet("#000000", [
      [0, -10.4],
      [1.95, -6.5],
      [1.95, -0.65],
      [0, 2.275],
    ]),
  ],
} as const;

export const LHI_BUG_STABILIZERS = {
  ...WASP_STABILIZERS,
  // Calibrated for the released turn response with WU levers, independent of hull bounds.
  inertiaPerMass: 128.9275,
  pairs: WASP_STABILIZERS.pairs.map((pair) => ({
    ...pair,
    x: pair.x - 1.7875,
  })),
} as const;
export const LHI_BUG_MOUNTS = [
  {
    id: "middle",
    position: [-1.7875, 0],
    angle: 0,
    accepts: ["weapon", "support"],
    required: false,
    layer: "beneath",
  },
  {
    id: "engine",
    position: [-10.2375, 0],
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
  sideX: -10.2375,
  length: 14.4625,
  fullLength: 28.925,
  width: 13,
  // Already in flight units, unlike drawing-space mount coordinates.
  contactRadiusFlight: 16,
  stabilizers: LHI_BUG_STABILIZERS,
  mounts: LHI_BUG_MOUNTS,
  commands: LHI_BUG_COMMANDS,
  slotLinkLines: {},
} as const;
