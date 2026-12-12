import { FIGHTER_MK2_CAD_MESHES } from "@void-drift/core";

// One nonzero-winding path per mesh avoids antialiased seams between facets.
// Normalise triangle winding so overlapping facets cannot cancel each other.
export const FIGHTER_MK2_MATERIAL_PATHS = FIGHTER_MK2_CAD_MESHES.map(
  ({ ramp, faces }) => ({
    ramp,
    path: faces
      .flatMap<readonly number[]>(([, ...triangles]) => triangles)
      .map((triangle) => {
        const [x1, y1, x2, y2, x3, y3] = triangle;
        const clockwise = (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1) >= 0;
        return clockwise
          ? `M ${x1} ${y1} L ${x2} ${y2} ${x3} ${y3} Z`
          : `M ${x1} ${y1} L ${x3} ${y3} ${x2} ${y2} Z`;
      })
      .join(" "),
  }),
);

// Bow-up paths in authored CAD units. Silhouettes follow the exposed facet
// boundaries. Interior paths retain the cockpit, wing creases and tail panels.
export const SCHEMATIC_PATHS = {
  // mode-a/src/lib/wasp.ts, upright 06.9 facets before the flight transform.
  wasp: {
    outline: [
      "M -3 -25 H 3 L 6 -10 18 6.5 13.5 12.5 9.5 11 7.3 18.8",
      "4.07521 17.43191 3.3 24.5 H -3.3 L -4.07521 17.43191",
      "-7.3 18.8 -9.5 11 -13.5 12.5 -18 6.5 -6 -10 Z",
    ].join(" "),
    details: [
      "M 0 -16 L 3 -10 3 -1 0 3.5 -3 -1 -3 -10 Z",
      "M -13.5 12.5 L -6 -10 H -3 M 3 -10 H 6 L 13.5 12.5",
      "M -9.5 11 L -7.4 10.1 -5 9 -3 -1 M 3 -1 L 5 9 7.4 10.1 9.5 11",
      "M 0 3.5 V 24.5",
    ].join(" "),
  },
  // mode-a/src/lib/scout.ts. The 6.8 u cockpit collar intersects the swept
  // leading edges at y = -15.16922 and forms the exposed bow.
  scout: {
    outline: [
      "M -3.49886 -15.16922 A 6.8 6.8 0 1 1 3.49886 -15.16922",
      "L 21 24 11 14 8 4 5 9 5 20 0 29 -5 20 -5 9 -8 4 -11 14 -21 24 Z",
    ].join(" "),
    details: [
      "M -3.49886 -15.16922 A 6.8 6.8 0 0 0 3.49886 -15.16922",
      "M 0 -27 A 6 6 0 1 0 0 -15 A 6 6 0 1 0 0 -27 Z",
      "M -5 20 L -4 -5 -1.92 -14.48 M 1.92 -14.48 L 4 -5 5 20",
      "M -8 4 L -4.2 0.2 M 4.2 0.2 L 8 4 M -11 14 L -6 -9",
    ].join(" "),
  },
  // core/src/ships/fighter-mk2.ts. Intersections of the overlapping meshes
  // are in the original CAD export, before flight scaling and nose registration.
  "fighter-mk2": {
    outline: [
      "M 0 -34.3125 L 7.875 -8.4375 7.19067 -6.38450 9.92093 1.91773",
      "11.25 2.25 20.8125 34.3125 20.73614 34.25594 15.5 36.5",
      "14.49132 36.09327 14.25 42.25 13.08246 35.52518 8.14599 33.53467",
      "0.97222 35.92593 0 37.5 -0.97222 35.92593 -8.14599 33.53467",
      "-13.08246 35.52518 -14.25 42.25 -14.49132 36.09327 -15.5 36.5",
      "-20.73614 34.25594 -20.8125 34.3125 -11.25 2.25 -9.92093 1.91773",
      "-7.19067 -6.38450 -7.875 -8.4375 Z",
    ].join(" "),
    details: [
      "M -20.8125 34.3125 L -14.7375 29.8125 -11.7 27.5625 -5.625 23.0625",
      "M 5.625 23.0625 L 11.7 27.5625 14.7375 29.8125 20.8125 34.3125",
      "M -1.75 -16.46 L -5.625 23.0625 0 37.5 5.625 23.0625 1.75 -16.46",
      "M -3.25 -3.5 L -2.75 11.5 0 35.25 2.75 11.5 3.25 -3.5",
      // Advance Mk.2 visor master centred on (0, -10).
      "M 0 -18.5 c -3.10891 4.45252 -2.99998 7.91084 -2.99998 15",
      "l 2.99998 2 2.99998 -2 c 0 -7.0789 0.24115 -10.52904 -2.99998 -15 z",
    ].join(" "),
  },
} as const;
