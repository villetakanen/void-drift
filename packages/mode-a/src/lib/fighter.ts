/** Accepted Lance with original 26° engine angle, in local units (+x forward). */
export const FIGHTER = {
  sideX: -12,
  arm: 15,
  // Direct angular response tuning, independent of forward thrust.
  turnResponse: 2.5,
  // The designer retained the original production angle after flight review.
  angle: (26 * Math.PI) / 180,
  // Paired equipment mounts sit outboard of the centreline, beneath the hull.
  hullMounts: [
    [5, -11],
    [5, 11],
  ],
  length: 48,
  width: 20,
} as const;
