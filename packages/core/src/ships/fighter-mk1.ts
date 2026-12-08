import { LEGACY_SHIP_SHADES as shade } from "@void-drift/design-system/canvas";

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
  cockpit: [
    [26, 0],
    [20, -3],
    [11, -3],
    [9, 0],
    [11, 3],
    [20, 3],
  ],
  cockpitColor: "#000000",
} as const;
