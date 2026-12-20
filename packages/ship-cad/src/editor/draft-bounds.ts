import { STABILIZER_ART } from "@void-drift/core";
import { circleCorners } from "../lib/circle-art";
import { getCockpit } from "../lib/cockpit-catalog";
import type { ResolvedFace } from "../lib/model";
import type {
  CirclePart,
  PlacedCockpit,
  StabilizerPair,
} from "../lib/model-schema";
import { faceExtrema } from "../lib/outline";
import { stabilizerTransform } from "../lib/stabilizer-art";
import { LEGACY_TO_WU } from "../lib/world-units";

type DraftItem =
  | { kind: "mesh"; groups: readonly (readonly ResolvedFace[])[] }
  | { kind: "circle"; part: CirclePart }
  | { kind: "cockpit"; part: PlacedCockpit };

// The preview faces up. Clipped stamps and transient plumes add no hull size.
export function draftBounds(
  items: readonly DraftItem[],
  stabilizers: readonly StabilizerPair[],
) {
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  function include({ x, y }: { x: number; y: number }) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }

  for (const item of items) {
    if (item.kind === "mesh") {
      for (const group of item.groups) {
        for (const face of group) faceExtrema(face).forEach(include);
      }
    } else if (item.kind === "circle") {
      circleCorners(item.part).forEach(include);
    } else {
      const { x, y, cockpit } = item.part;
      const { footprint } = getCockpit(cockpit);
      if (footprint.kind === "circle") {
        circleCorners({
          x,
          y,
          radius: footprint.radius * LEGACY_TO_WU,
        }).forEach(include);
      } else {
        for (const [dx, dy] of footprint.points) {
          include({ x: x + dx * LEGACY_TO_WU, y: y + dy * LEGACY_TO_WU });
        }
      }
    }
  }
  for (const pair of stabilizers) {
    for (const side of [-1, 1] as const) {
      const t = stabilizerTransform(pair, side);
      for (const [x, y] of STABILIZER_ART.housing.points) {
        include({ x: t.x + t.a * x + t.c * y, y: t.y + t.b * x + t.d * y });
      }
    }
  }
  if (left === Infinity) return { length: 0, beam: 0, cx: 0, cy: 0 };
  return {
    length: bottom - top,
    beam: right - left,
    cx: (left + right) / 2,
    cy: (top + bottom) / 2,
  };
}
