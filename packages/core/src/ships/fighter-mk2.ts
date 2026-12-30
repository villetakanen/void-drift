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
      ["60", [0, -18.3625, 0, 6.3375, -7.9625, 5.85]],
      ["10", [0, -18.3625, 7.9625, 5.85, 0, 6.3375]],
      ["50", [-7.9625, 5.85, 0, 6.3375, -8.2875, 20.8]],
      ["10", [7.9625, 5.85, 8.2875, 20.8, 0, 6.3375]],
      ["10", [0, 6.3375, 0, 23.5625, -8.2875, 20.8]],
      ["30", [0, 6.3375, 8.2875, 20.8, 0, 23.5625]],
    ],
  },
  {
    ramp: "adv-mk2",
    faces: [
      [
        "20",
        [-13.4875, 22.2625, 0, 16.7375, -10.075, 23.725],
        [0, 16.7375, -13.4875, 22.2625, 0, 11.375],
      ],
      [
        "40",
        [13.4875, 22.2625, 10.075, 23.725, 0, 16.7375],
        [0, 16.7375, 0, 11.375, 13.4875, 22.2625],
      ],
      ["10", [-10.075, 23.725, 0, 16.7375, 0, 19.6625]],
      ["30", [10.075, 23.725, 0, 19.6625, 0, 16.7375]],
      [
        "60",
        [0, -22.303125, -4.3875, -3.290625, -5.11875, -5.484375],
        [-4.3875, -3.290625, 0, -22.303125, -2.19375, 0],
        [-4.3875, -3.290625, -2.19375, 0, -5.85, 1.096875],
        [-5.85, 1.096875, -2.19375, 0, -3.65625, 14.990625],
        [-5.85, 1.096875, -3.65625, 14.990625, -7.3125, 1.4625],
        [-9.579375, 19.378125, -13.528125, 22.303125, -7.3125, 1.4625],
        [-3.65625, 14.990625, -7.605, 17.915625, -7.3125, 1.4625],
        [-7.605, 17.915625, -9.579375, 19.378125, -7.3125, 1.4625],
        [-9.579375, 19.378125, -7.605, 17.915625, -9.2625, 27.4625],
      ],
      [
        "20",
        [0, -22.303125, 5.11875, -5.484375, 4.3875, -3.290625],
        [4.3875, -3.290625, 2.19375, 0, 0, -22.303125],
        [4.3875, -3.290625, 5.85, 1.096875, 2.19375, 0],
        [5.85, 1.096875, 3.65625, 14.990625, 2.19375, 0],
        [5.85, 1.096875, 7.3125, 1.4625, 3.65625, 14.990625],
        [13.528125, 22.303125, 9.579375, 19.378125, 7.3125, 1.4625],
        [9.579375, 19.378125, 7.605, 17.915625, 7.3125, 1.4625],
        [7.605, 17.915625, 3.65625, 14.990625, 7.3125, 1.4625],
        [9.579375, 19.378125, 9.2625, 27.4625, 7.605, 17.915625],
      ],
      [
        "40",
        [0, -22.303125, 3.65625, 14.990625, -3.65625, 14.990625],
        [-3.65625, 14.990625, 3.65625, 14.990625, 0, 24.375],
      ],
      ["40", [-3.65625, 14.990625, 0, 24.375, -5.11875, 16.0875]],
      ["01", [3.65625, 14.990625, 5.11875, 16.0875, 0, 24.375]],
      ["50", [-1.7875, 7.475, -2.1125, -2.275, 0, -2.1125]],
      ["10", [2.1125, -2.275, 1.7875, 7.475, 0, -2.1125]],
      [
        "50",
        [0, -2.1125, 0, 6.0125, -1.7875, 7.475],
        [0, 6.0125, 0, 22.9125, -1.7875, 7.475],
      ],
      [
        "30",
        [0, 22.9125, 0, 6.0125, 1.7875, 7.475],
        [0, 6.0125, 0, -2.1125, 1.7875, 7.475],
      ],
    ],
  },
] as const satisfies readonly {
  ramp: FacetRamp;
  faces: readonly (readonly [FacetStop, ...(readonly (readonly number[])[])])[];
}[];

// Fit the first draft to the production Fighter beam. Both dimensions are WU.
const scale = 26 / 27.05625;
const length = (22.303125 + 27.4625) * scale;
// Nose-to-nose with the 47.45 WU Fighter, the new pivot is half the extra length aft.
const mountOffsetX = (length - 47.45) / 2;
const noseX = 31.2 + mountOffsetX;

/** Physical hull data; mountOffsetX re-registers shared Fighter mounts. */
export const FIGHTER_MK2_HULL = {
  length,
  width: 26,
  mountOffsetX,
  radius: noseX,
  // Calibrated for the released turn response with WU levers, independent of hull bounds.
  inertiaPerMass: 465.83716445424403,
} as const;

/** Two independently priced optional nose pairs, registered to the normalized hull. */
export const FIGHTER_MK2_STABILIZERS = {
  installation: "optional",
  energy: "per-pair",
  inertiaPerMass: FIGHTER_MK2_HULL.inertiaPerMass,
  pairs: [
    {
      x: 31.2 + (23.075 - 31.2) * scale + mountOffsetX,
      y: 2.275 * scale,
      fx: -Math.cos((73 * Math.PI) / 180),
      fy: Math.sin((73 * Math.PI) / 180),
      side: 1,
      forceYSide: -1,
    },
    {
      x: 31.2 + (18.85 - 31.2) * scale + mountOffsetX,
      y: 3.575 * scale,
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
  sideX: -7.8 + mountOffsetX,
  arm: 9.75,
  turnResponse: 2.5,
  angle: (26 * Math.PI) / 180,
  hullMounts: [
    [3.25 + mountOffsetX, -7.15],
    [3.25 + mountOffsetX, 7.15],
  ],
  aftMounts: [
    [-11.05 + mountOffsetX, -3.25],
    [-11.05 + mountOffsetX, 3.25],
  ],
  length: FIGHTER_MK2_HULL.length,
  width: 13,
  contactRadius: FIGHTER_MK2_HULL.radius,
  // The Hangar crossbar is schematic; keep it on the planner's half-unit grid.
  slotLinkLines: { right: -25.675 },
} as const;

// Authored wing lettering in the first draft's CAD coordinates. The paths are
// filled outlines, not installed fonts or raster stamps.
const chromeMarkings = [
  {
    stop: "80",
    cadPosition: [-6.9875, 8.775],
    angle: 106,
    scale: 0.0034359,
    origin: [-1583.5, 357.5],
    path: "M70 0L70 -715L204 -715L535 -483L540 -483L871 -715L1005 -715L1005 0L845 0L845 -515L618 -363L618 0L458 0L458 -363L230 -515L230 0ZM1145 0L1145 -713L1305 -713L1305 -422L1543 -422L1778 -713L1977 -713L1683 -357L1977 0L1778 0L1542 -292L1305 -292L1305 0ZM2047 0L2047 -143L2207 -143L2207 0ZM2299 0L2299 -212Q2299 -312 2355 -367Q2411 -422 2518 -422L2847 -422Q2942 -422 2942 -503Q2942 -584 2847 -584L2315 -584L2315 -714L2878 -714Q2982 -714 3039.5 -658Q3097 -602 3097 -503Q3097 -404 3039.5 -348Q2982 -292 2878 -292L2540 -292Q2497 -292 2475.5 -270.5Q2454 -249 2454 -210L2454 -129L3078 -129L3078 0Z",
  },
  {
    stop: "40",
    cadPosition: [7.787, 8.5475],
    angle: -106,
    scale: 0.00110175,
    origin: [-4435.5, 358],
    path: "M10 0L332 -715L579 -715L901 0L727 0L659 -151L252 -151L184 0ZM310 -281L601 -281L462 -590L449 -590ZM981 0L981 -715L1099 -715L1419 -716Q1613 -716 1720 -625Q1827 -534 1827 -358Q1827 -182 1720 -91Q1613 0 1419 0ZM1408 -586L1141 -586L1141 -130L1408 -130Q1534 -130 1599 -185Q1664 -240 1664 -358Q1664 -477 1599 -531.5Q1534 -586 1408 -586ZM2179 0L1857 -715L2031 -715L2296 -125L2309 -125L2574 -715L2748 -715L2426 0ZM2758 0L3080 -715L3327 -715L3649 0L3475 0L3407 -151L3000 -151L2932 0ZM3058 -281L3349 -281L3210 -590L3197 -590ZM3729 0L3729 -715L3891 -715L4397 -201L4397 -715L4557 -715L4557 0L4395 0L3889 -515L3889 0ZM5065 5Q4867 5 4762 -86.5Q4657 -178 4657 -358Q4657 -537 4762 -629Q4867 -721 5065 -720L5425 -718L5425 -590L5076 -590Q4946 -590 4883 -535Q4820 -480 4820 -358Q4820 -236 4883 -180.5Q4946 -125 5076 -125L5435 -125L5435 5ZM5535 0L5535 -715L6319 -715L6319 -585L5695 -585L5695 -427L6261 -427L6261 -297L5695 -297L5695 -130L6319 -130L6319 0ZM6719 0L6987 -357L6719 -715L6914 -715L7129 -422L7221 -422L7436 -715L7631 -715L7363 -357L7631 0L7435 0L7221 -292L7129 -292L6915 0ZM7681 -234L7681 -349L7987 -349L7987 -234ZM8097 0L8097 -715L8861 -715L8861 -585L8257 -585L8257 -387L8783 -387L8783 -257L8257 -257L8257 0Z",
  },
] as const;

export const FIGHTER_MK2_CAD_COCKPIT = { x: 0, y: -6.5 } as const;

/** Advance Fighter Mk.2 artwork. */
export const FIGHTER_MK2_DRAWING = {
  width: 13,
  cockpit: {
    x: noseX - (FIGHTER_MK2_CAD_COCKPIT.y + 22.303125) * scale,
    y: FIGHTER_MK2_CAD_COCKPIT.x * scale,
  },
  markings: chromeMarkings.map((marking) => ({
    path: marking.path,
    color: facetRampColor("chrome", marking.stop),
    x: noseX - (marking.cadPosition[1] + 22.303125) * scale,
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
          noseX - (tri[i + 1] + 22.303125) * scale,
          tri[i] * scale,
        ]),
      })),
    ),
  ),
};
