import type { CadPoint2D } from "./model";

// Separating axes distinguish positive shared area from touching edges or nodes.
export function trianglesOverlap(
  a: readonly CadPoint2D[],
  b: readonly CadPoint2D[],
): boolean {
  for (const triangle of [a, b]) {
    const [p, q, r] = triangle;
    if ((q.x - p.x) * (r.y - p.y) === (q.y - p.y) * (r.x - p.x)) return false;
    for (let i = 0; i < 3; i++) {
      const p = triangle[i],
        q = triangle[(i + 1) % 3];
      const project = (v: CadPoint2D) => (q.y - p.y) * v.x - (q.x - p.x) * v.y;
      const ap = a.map(project),
        bp = b.map(project);
      if (
        Math.max(...ap) <= Math.min(...bp) ||
        Math.max(...bp) <= Math.min(...ap)
      )
        return false;
    }
  }
  return true;
}
