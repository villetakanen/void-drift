import { LEGACY_SHIP_SHADES as shade } from "@void-drift/design-system/canvas";
import { AEGIS_VISOR_OUTLINE } from "./aegis-visor";
import { FIGHTER_MK1_STABILIZERS } from "./stabilizers";

const cockpitCentre = [17.5, 0] as const;
const length = 48;

/** Chassis geometry in ship-local units (+x forward); angle is in radians. */
export const FIGHTER_MK1_CHASSIS = {
  stabilizers: FIGHTER_MK1_STABILIZERS,
  mass: 95,
  baseSpeed: 330,
  sideX: -12,
  arm: 15,
  turnResponse: 2.5,
  angle: (26 * Math.PI) / 180,
  hullMounts: [
    [5, -11],
    [5, 11],
  ],
  aftMounts: [
    [-17, -5],
    [-17, 5],
  ],
  length,
  width: 20,
  contactRadius: length,
  slotLinkLines: { right: -40 },
} as const;

/** Mk.1 Fighter artwork in local units (+x forward), independent of a playable build. */
export const FIGHTER_MK1_DRAWING = {
  hull: [
    [48, 0],
    [-18, -20],
    [-25, -17],
    [-19, 0],
    [-25, 17],
    [-18, 20],
  ],
  facets: [
    shade["95"],
    shade["70"],
    shade["30"],
    shade["01"],
    shade["10"],
    shade["50"],
  ],
  facetOrigin: [-3, 0],
  ridge: [
    [38, 0],
    [-15, -4],
    [-21, 0],
    [-15, 4],
  ],
  ridgeColor: "#a2d8df",
  ridgeShade: [
    [38, 0],
    [-21, 0],
    [-15, 4],
  ],
  ridgeShadeColor: "#51869e",
  cockpitCentre,
  cockpit: AEGIS_VISOR_OUTLINE.map(
    ([x, y]) => [cockpitCentre[0] - y, cockpitCentre[1] + x] as const,
  ),
  cockpitColor: "#000000",
} as const;
