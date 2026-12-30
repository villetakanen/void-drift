import { hitTestFace } from "../lib/body";
import type { CadPoint2D, ResolvedFace } from "../lib/model";
import type { Model } from "../lib/model-schema";
import { distanceSquared } from "../lib/outline";
import type { SplitEdge } from "../lib/split-edge";

export function hitSplitEdge(
  model: Model,
  faces: readonly ResolvedFace[],
  point: CadPoint2D,
  tolerance: number,
): { edge: SplitEdge; ratio: number } | null {
  const inside = hitTestFace(faces, point);
  const indices = inside === null ? faces.map((_, i) => i).reverse() : [inside];
  const nodes = new Map(model.nodes.map((node) => [node.id, node]));
  for (const index of indices) {
    const face = model.faces.find((item) => item.id === faces[index].id);
    if (!face) continue;
    let best: { edge: SplitEdge; ratio: number; distance: number } | null =
      null;
    for (let i = 0; i < 3; i++) {
      const edge: SplitEdge = [face.nodes[i], face.nodes[(i + 1) % 3]];
      const a = nodes.get(edge[0]);
      const b = nodes.get(edge[1]);
      if (!a || !b) continue;
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const length = dx * dx + dy * dy;
      const ratio = length
        ? Math.max(
            0,
            Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length),
          )
        : 0;
      const vertices = faces[index].vertices;
      const distance = Math.sqrt(
        distanceSquared(point, vertices[i], vertices[(i + 1) % 3]),
      );
      if (!best || distance < best.distance) best = { edge, ratio, distance };
    }
    if (best && best.distance <= tolerance) return best;
  }
  return null;
}
