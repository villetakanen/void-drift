import {
  BUILD_FLIGHT_SCALE,
  buildHullPoints,
  defaultLoadout,
  drawBuild,
} from "@void-drift/mode-a";

export type ReferenceShip = "wasp" | "fighter-mk2";

const builds = {
  wasp: defaultLoadout("wasp"),
  "fighter-mk2": defaultLoadout("fighter-mk2"),
};

export function referenceBounds(ship: ReferenceShip) {
  // Both ships' stabilizer housings fit within their hull bounds.
  const points = buildHullPoints(ship);
  const across = points.map(([, y]) => y * BUILD_FLIGHT_SCALE);
  const aft = points.map(([x]) => -x * BUILD_FLIGHT_SCALE);
  const left = Math.min(...across);
  const right = Math.max(...across);
  const top = Math.min(...aft);
  const bottom = Math.max(...aft);
  return {
    length: bottom - top,
    beam: right - left,
    cx: (left + right) / 2,
    cy: (top + bottom) / 2,
  };
}

export function drawReference(
  ctx: CanvasRenderingContext2D,
  ship: ReferenceShip,
) {
  drawBuild(
    ctx,
    builds[ship],
    0,
    0,
    -Math.PI / 2,
    BUILD_FLIGHT_SCALE,
    "",
    undefined,
    [],
  );
}
