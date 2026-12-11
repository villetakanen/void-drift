import {
  type FacetRamp,
  type FacetStop,
  facetRampColor,
} from "@void-drift/design-system/canvas";
import type { StabilizerGroup } from "./stabilizers";

// ShipCAD export, in paint order and CAD coordinates (+x starboard, -y bow).
// Each row is a ramp stop followed by its triangles. Cockpit and stamp are separate.
export const FIGHTER_MK2_CAD_MESHES = [
  {
    ramp: "weapon",
    faces: [
      ["60", [0, -28.25, 0, 9.75, -12.25, 9]],
      ["10", [0, -28.25, 12.25, 9, 0, 9.75]],
      ["50", [-12.25, 9, 0, 9.75, -12.75, 32]],
      ["10", [12.25, 9, 12.75, 32, 0, 9.75]],
      ["10", [0, 9.75, 0, 36.25, -12.75, 32]],
      ["30", [0, 9.75, 12.75, 32, 0, 36.25]],
    ],
  },
  {
    ramp: "adv-mk2",
    faces: [
      [
        "20",
        [-20.75, 34.25, 0, 25.75, -15.5, 36.5],
        [0, 25.75, -20.75, 34.25, 0, 17.5],
      ],
      [
        "40",
        [20.75, 34.25, 15.5, 36.5, 0, 25.75],
        [0, 25.75, 0, 17.5, 20.75, 34.25],
      ],
      ["10", [-15.5, 36.5, 0, 25.75, 0, 30.25]],
      ["30", [15.5, 36.5, 0, 30.25, 0, 25.75]],
      [
        "60",
        [0, -34.3125, -6.75, -5.0625, -7.875, -8.4375],
        [-6.75, -5.0625, 0, -34.3125, -3.375, 0],
        [-6.75, -5.0625, -3.375, 0, -9, 1.6875],
        [-9, 1.6875, -3.375, 0, -5.625, 23.0625],
        [-9, 1.6875, -5.625, 23.0625, -11.25, 2.25],
        [-14.737499999999999, 29.8125, -20.8125, 34.3125, -11.25, 2.25],
        [-5.625, 23.0625, -11.7, 27.5625, -11.25, 2.25],
        [-11.7, 27.5625, -14.737499999999999, 29.8125, -11.25, 2.25],
        [-14.737499999999999, 29.8125, -11.7, 27.5625, -14.25, 42.25],
      ],
      [
        "20",
        [0, -34.3125, 7.875, -8.4375, 6.75, -5.0625],
        [6.75, -5.0625, 3.375, 0, 0, -34.3125],
        [6.75, -5.0625, 9, 1.6875, 3.375, 0],
        [9, 1.6875, 5.625, 23.0625, 3.375, 0],
        [9, 1.6875, 11.25, 2.25, 5.625, 23.0625],
        [20.8125, 34.3125, 14.737499999999999, 29.8125, 11.25, 2.25],
        [14.737499999999999, 29.8125, 11.7, 27.5625, 11.25, 2.25],
        [11.7, 27.5625, 5.625, 23.0625, 11.25, 2.25],
        [14.737499999999999, 29.8125, 14.25, 42.25, 11.7, 27.5625],
      ],
      [
        "40",
        [0, -34.3125, 5.625, 23.0625, -5.625, 23.0625],
        [-5.625, 23.0625, 5.625, 23.0625, 0, 37.5],
      ],
      ["40", [-5.625, 23.0625, 0, 37.5, -7.875, 24.75]],
      ["01", [5.625, 23.0625, 7.875, 24.75, 0, 37.5]],
      ["50", [-2.75, 11.5, -3.25, -3.5, 0, -3.25]],
      ["10", [3.25, -3.5, 2.75, 11.5, 0, -3.25]],
      [
        "50",
        [0, -3.25, 0, 9.25, -2.75, 11.5],
        [0, 9.25, 0, 35.25, -2.75, 11.5],
      ],
      ["30", [0, 35.25, 0, 9.25, 2.75, 11.5], [0, 9.25, 0, -3.25, 2.75, 11.5]],
    ],
  },
] as const satisfies readonly {
  ramp: FacetRamp;
  faces: readonly (readonly [FacetStop, ...(readonly (readonly number[])[])])[];
}[];

const scale = 40 / 41.625;
const length = (34.3125 + 42.25) * scale;
// Nose-to-nose with the 73 u Fighter, the new pivot is half the extra length aft.
const mountOffsetX = (length - 73) / 2;
const noseX = 48 + mountOffsetX;

/** Physical hull data; mountOffsetX re-registers shared Fighter mounts. */
export const FIGHTER_MK2_HULL = {
  length,
  width: 40,
  mountOffsetX,
  radius: noseX,
  inertiaPerMass: (length ** 2 + 40 ** 2) / 12 + (noseX - length / 2) ** 2,
} as const;

/** Two independently priced optional nose pairs, registered to the normalized hull. */
export const FIGHTER_MK2_STABILIZERS = {
  installation: "optional",
  energy: "per-pair",
  inertiaPerMass: FIGHTER_MK2_HULL.inertiaPerMass,
  pairs: [
    {
      x: 48 + (35.5 - 48) * scale + mountOffsetX,
      y: 3.5 * scale,
      fx: -Math.cos((73 * Math.PI) / 180),
      fy: Math.sin((73 * Math.PI) / 180),
      side: 1,
      forceYSide: -1,
    },
    {
      x: 48 + (29 - 48) * scale + mountOffsetX,
      y: 5.5 * scale,
      fx: -Math.cos((73 * Math.PI) / 180),
      fy: Math.sin((73 * Math.PI) / 180),
      side: 1,
      forceYSide: -1,
    },
  ],
} as const satisfies StabilizerGroup;

/** Preview physical chassis; equipment mounts retain their nose-aligned registration. */
export const FIGHTER_MK2_CHASSIS = {
  stabilizers: FIGHTER_MK2_STABILIZERS,
  mass: 95,
  baseSpeed: 330,
  sideX: -12 + mountOffsetX,
  arm: 15,
  turnResponse: 2.5,
  angle: (26 * Math.PI) / 180,
  hullMounts: [
    [5 + mountOffsetX, -11],
    [5 + mountOffsetX, 11],
  ],
  aftMounts: [
    [-17 + mountOffsetX, -5],
    [-17 + mountOffsetX, 5],
  ],
  length: FIGHTER_MK2_HULL.length,
  width: 20,
  contactRadius: FIGHTER_MK2_HULL.radius,
  // The Hangar crossbar is schematic; keep it on the planner's half-unit grid.
  slotLinkLines: { right: -39.5 },
} as const;

// Authored wing lettering in the first draft's CAD coordinates. The paths are
// filled outlines, not installed fonts or raster stamps.
const chromeMarkings = [
  {
    stop: "80",
    cadPosition: [-10.75, 13.5],
    angle: 106,
    scale: 0.005286,
    origin: [-1583.5, 357.5],
    path: "M70 0L70 -715L204 -715L535 -483L540 -483L871 -715L1005 -715L1005 0L845 0L845 -515L618 -363L618 0L458 0L458 -363L230 -515L230 0ZM1145 0L1145 -713L1305 -713L1305 -422L1543 -422L1778 -713L1977 -713L1683 -357L1977 0L1778 0L1542 -292L1305 -292L1305 0ZM2047 0L2047 -143L2207 -143L2207 0ZM2299 0L2299 -212Q2299 -312 2355 -367Q2411 -422 2518 -422L2847 -422Q2942 -422 2942 -503Q2942 -584 2847 -584L2315 -584L2315 -714L2878 -714Q2982 -714 3039.5 -658Q3097 -602 3097 -503Q3097 -404 3039.5 -348Q2982 -292 2878 -292L2540 -292Q2497 -292 2475.5 -270.5Q2454 -249 2454 -210L2454 -129L3078 -129L3078 0Z",
  },
  {
    stop: "40",
    cadPosition: [11.98, 13.15],
    angle: -106,
    scale: 0.001695,
    origin: [-4435.5, 358],
    path: "M10 0L332 -715L579 -715L901 0L727 0L659 -151L252 -151L184 0ZM310 -281L601 -281L462 -590L449 -590ZM981 0L981 -715L1099 -715L1419 -716Q1613 -716 1720 -625Q1827 -534 1827 -358Q1827 -182 1720 -91Q1613 0 1419 0ZM1408 -586L1141 -586L1141 -130L1408 -130Q1534 -130 1599 -185Q1664 -240 1664 -358Q1664 -477 1599 -531.5Q1534 -586 1408 -586ZM2179 0L1857 -715L2031 -715L2296 -125L2309 -125L2574 -715L2748 -715L2426 0ZM2758 0L3080 -715L3327 -715L3649 0L3475 0L3407 -151L3000 -151L2932 0ZM3058 -281L3349 -281L3210 -590L3197 -590ZM3729 0L3729 -715L3891 -715L4397 -201L4397 -715L4557 -715L4557 0L4395 0L3889 -515L3889 0ZM5065 5Q4867 5 4762 -86.5Q4657 -178 4657 -358Q4657 -537 4762 -629Q4867 -721 5065 -720L5425 -718L5425 -590L5076 -590Q4946 -590 4883 -535Q4820 -480 4820 -358Q4820 -236 4883 -180.5Q4946 -125 5076 -125L5435 -125L5435 5ZM5535 0L5535 -715L6319 -715L6319 -585L5695 -585L5695 -427L6261 -427L6261 -297L5695 -297L5695 -130L6319 -130L6319 0ZM6719 0L6987 -357L6719 -715L6914 -715L7129 -422L7221 -422L7436 -715L7631 -715L7363 -357L7631 0L7435 0L7221 -292L7129 -292L6915 0ZM7681 -234L7681 -349L7987 -349L7987 -234ZM8097 0L8097 -715L8861 -715L8861 -585L8257 -585L8257 -387L8783 -387L8783 -257L8257 -257L8257 0Z",
  },
] as const;

export const FIGHTER_MK2_CAD_COCKPIT = { x: 0, y: -10 } as const;

/** Advance Fighter Mk.2 artwork. */
export const FIGHTER_MK2_DRAWING = {
  width: 20,
  cockpit: {
    x: noseX - (FIGHTER_MK2_CAD_COCKPIT.y + 34.3125) * scale,
    y: FIGHTER_MK2_CAD_COCKPIT.x * scale,
  },
  markings: chromeMarkings.map((marking) => ({
    path: marking.path,
    color: facetRampColor("chrome", marking.stop),
    x: noseX - (marking.cadPosition[1] + 34.3125) * scale,
    y: marking.cadPosition[0] * scale,
    angle: ((marking.angle + 90) * Math.PI) / 180,
    scale: marking.scale * scale,
    origin: marking.origin,
  })),
  facets: FIGHTER_MK2_CAD_MESHES.flatMap(({ ramp, faces }) =>
    faces.flatMap(([stop, ...tris]) =>
      tris.map((tri) => ({
        ramp,
        stop,
        color: facetRampColor(ramp, stop),
        points: [0, 2, 4].map((i): readonly [number, number] => [
          noseX - (tri[i + 1] + 34.3125) * scale,
          tri[i] * scale,
        ]),
      })),
    ),
  ),
};
