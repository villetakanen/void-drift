import { LEGACY_SHIP_SHADES as shade } from "@void-drift/design-system/canvas";
import { AEGIS_VISOR_OUTLINE } from "./aegis-visor";
import { FIGHTER_MK1_STABILIZERS } from "./stabilizers";

const cockpitCentre = [11.375, 0] as const;
const length = 31.2;

/** Chassis geometry in ship-local units (+x forward); angle is in radians. */
export const FIGHTER_MK1_CHASSIS = {
  stabilizers: FIGHTER_MK1_STABILIZERS,
  mass: 95,
  baseSpeed: 330,
  sideX: -7.8,
  arm: 9.75,
  turnResponse: 2.5,
  angle: (26 * Math.PI) / 180,
  hullMounts: [
    [3.25, -7.15],
    [3.25, 7.15],
  ],
  aftMounts: [
    [-11.05, -3.25],
    [-11.05, 3.25],
  ],
  length,
  width: 13,
  contactRadius: length,
  slotLinkLines: { right: -26 },
} as const;

/** Mk.1 Fighter artwork in local units (+x forward), independent of a playable build. */
export const FIGHTER_MK1_DRAWING = {
  hull: [
    [31.2, 0],
    [-11.7, -13],
    [-16.25, -11.05],
    [-12.35, 0],
    [-16.25, 11.05],
    [-11.7, 13],
  ],
  facets: [
    shade["95"],
    shade["70"],
    shade["30"],
    shade["01"],
    shade["10"],
    shade["50"],
  ],
  facetOrigin: [-1.95, 0],
  ridge: [
    [24.7, 0],
    [-9.75, -2.6],
    [-13.65, 0],
    [-9.75, 2.6],
  ],
  ridgeColor: "#a2d8df",
  ridgeShade: [
    [24.7, 0],
    [-13.65, 0],
    [-9.75, 2.6],
  ],
  ridgeShadeColor: "#51869e",
  cockpitCentre,
  cockpit: AEGIS_VISOR_OUTLINE.map(
    ([x, y]) => [cockpitCentre[0] - y, cockpitCentre[1] + x] as const,
  ),
  cockpitColor: "#000000",
} as const;
