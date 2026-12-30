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

// Bow-up paths in world units. Silhouettes follow the exposed facet
// boundaries. Interior paths retain the cockpit, wing creases and tail panels.
export const SCHEMATIC_PATHS = {
  // core/src/ships/wasp.ts, upright 06.9 facets.
  wasp: {
    outline: [
      "M -1.95 -16.25 H 1.95 L 3.9 -6.5 11.7 4.225 8.775 8.125 6.175 7.15 4.745 12.22",
      "2.6488865 11.3307415 2.145 15.925 H -2.145 L -2.6488865 11.3307415",
      "-4.745 12.22 -6.175 7.15 -8.775 8.125 -11.7 4.225 -3.9 -6.5 Z",
    ].join(" "),
    details: [
      "M 0 -10.4 L 1.95 -6.5 1.95 -0.65 0 2.275 -1.95 -0.65 -1.95 -6.5 Z",
      "M -8.775 8.125 L -3.9 -6.5 H -1.95 M 1.95 -6.5 H 3.9 L 8.775 8.125",
      "M -6.175 7.15 L -4.81 6.565 -3.25 5.85 -1.95 -0.65 M 1.95 -0.65 L 3.25 5.85 4.81 6.565 6.175 7.15",
      "M 0 2.275 V 15.925",
    ].join(" "),
  },
  // mode-a/src/lib/scout.ts. The 4.42 WU cockpit collar intersects the swept
  // leading edges at y = -9.859993 and forms the exposed bow.
  scout: {
    outline: [
      "M -2.274259 -9.859993 A 4.42 4.42 0 1 1 2.274259 -9.859993",
      "L 13.65 15.6 7.15 9.1 5.2 2.6 3.25 5.85 3.25 13 0 18.85 -3.25 13 -3.25 5.85 -5.2 2.6 -7.15 9.1 -13.65 15.6 Z",
    ].join(" "),
    details: [
      "M -2.274259 -9.859993 A 4.42 4.42 0 0 0 2.274259 -9.859993",
      "M 0 -17.55 A 3.9 3.9 0 1 0 0 -9.75 A 3.9 3.9 0 1 0 0 -17.55 Z",
      "M -3.25 13 L -2.6 -3.25 -1.248 -9.412 M 1.248 -9.412 L 2.6 -3.25 3.25 13",
      "M -5.2 2.6 L -2.73 0.13 M 2.73 0.13 L 5.2 2.6 M -7.15 9.1 L -3.9 -5.85",
    ].join(" "),
  },
  // core/src/ships/fighter-mk2.ts. Intersections of the overlapping meshes
  // are in the CAD draft, before width adjustment and nose registration.
  "fighter-mk2": {
    outline: [
      "M 0 -22.303125 L 5.11875 -5.484375 4.6739355 -4.149925 6.4486045 1.2465245",
      "7.3125 1.4625 13.528125 22.303125 13.478491 22.266361 10.075 23.725",
      "9.419358 23.4606255 9.2625 27.4625 8.503599 23.091367 5.2948935 21.7975355",
      "0.631943 23.3518545 0 24.375 -0.631943 23.3518545 -5.2948935 21.7975355",
      "-8.503599 23.091367 -9.2625 27.4625 -9.419358 23.4606255 -10.075 23.725",
      "-13.478491 22.266361 -13.528125 22.303125 -7.3125 1.4625 -6.4486045 1.2465245",
      "-4.6739355 -4.149925 -5.11875 -5.484375 Z",
    ].join(" "),
    details: [
      "M -13.528125 22.303125 L -9.579375 19.378125 -7.605 17.915625 -3.65625 14.990625",
      "M 3.65625 14.990625 L 7.605 17.915625 9.579375 19.378125 13.528125 22.303125",
      "M -1.1375 -10.699 L -3.65625 14.990625 0 24.375 3.65625 14.990625 1.1375 -10.699",
      "M -2.1125 -2.275 L -1.7875 7.475 0 22.9125 1.7875 7.475 2.1125 -2.275",
      // Advance Mk.2 visor master centred on (0, -6.5).
      "M 0 -12.025 c -2.0207915 2.894138 -1.949987 5.142046 -1.949987 9.75",
      "l 1.949987 1.3 1.949987 -1.3 c 0 -4.601285 0.1567475 -6.843876 -1.949987 -9.75 z",
    ].join(" "),
  },
} as const;
