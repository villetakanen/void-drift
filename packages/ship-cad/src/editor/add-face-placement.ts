import { type AddFacePoint, snapAddFacePosition } from "../lib/add-face";
import type { CadPoint2D } from "../lib/model";
import type { ModelNode } from "../lib/model-schema";

export function centrelineDistanceCss(
  clientX: number,
  rect: { left: number; width: number },
  stageWidth: number,
  view: { centre: { x: number }; level: number },
): number {
  return Math.abs(
    ((clientX - rect.left) * stageWidth) / rect.width -
      (stageWidth / 2 - view.centre.x * view.level),
  );
}

// Pointer hit testing precedes the wider centreline snap; keyboard placement
// uses only the ordinary quarter-unit snap and exact-coordinate reuse.
export function addFacePointAt(
  point: CadPoint2D,
  nodes: readonly ModelNode[],
  targetMesh: string | null,
  level: number,
  centrelineDistance: number | null,
): AddFacePoint {
  const eligible = [...nodes]
    .reverse()
    .filter((node) => !targetMesh || node.mesh === targetMesh);
  if (centrelineDistance !== null) {
    const hit = eligible.find(
      (node) => Math.hypot(node.x - point.x, node.y - point.y) <= 8 / level,
    );
    if (hit) return { kind: "node", id: hit.id };
  }
  const position = snapAddFacePosition({
    x: centrelineDistance !== null && centrelineDistance <= 8 ? 0 : point.x,
    y: point.y,
  });
  const node = eligible.find(
    (item) => item.x === position.x && item.y === position.y,
  );
  return node
    ? { kind: "node", id: node.id }
    : { kind: "position", ...position };
}
