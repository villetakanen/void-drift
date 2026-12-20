import type { CadPoint2D as Point, ResolvedFace } from "./model";
import type { Vertex } from "./model-schema";

// A control belongs to the segment leaving this vertex, including the closing edge.
export type OutlinePoint = Point & { control?: Point };
export type FaceVertex = Vertex & { control?: Vertex };

export function traceOutline(ctx: CanvasPath, loop: readonly OutlinePoint[]) {
  ctx.moveTo(loop[0].x, loop[0].y);
  loop.forEach(({ control }, i) => {
    const b = loop[(i + 1) % loop.length];
    if (control) ctx.quadraticCurveTo(control.x, control.y, b.x, b.y);
    else if (i + 1 < loop.length) ctx.lineTo(b.x, b.y);
  });
  ctx.closePath();
}

export function outlineData(
  loop: readonly OutlinePoint[],
  project: (p: Point) => Point = (p) => p,
) {
  function pair(p: Point) {
    const { x, y } = project(p);
    return `${x} ${y}`;
  }
  let data = `M ${pair(loop[0])}`;
  loop.forEach(({ control }, i) => {
    if (control)
      data += ` Q ${pair(control)} ${pair(loop[(i + 1) % loop.length])}`;
    else if (i + 1 < loop.length) data += ` L ${pair(loop[i + 1])}`;
  });
  return `${data} Z`;
}

export function faceExtrema({ vertices }: ResolvedFace): Vertex[] {
  if (!vertices.some((v) => v.control)) return vertices;
  const points: Vertex[] = [...vertices];
  vertices.forEach((a, i) => {
    const c = a.control;
    if (!c) return;
    const b = vertices[(i + 1) % 3];
    for (const axis of ["x", "y", "z"] as const) {
      const t = (a[axis] - c[axis]) / (a[axis] - 2 * c[axis] + b[axis]);
      if (t > 0 && t < 1) {
        const at = (k: keyof Vertex) =>
          (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k];
        points.push({ x: at("x"), y: at("y"), z: at("z") });
      }
    }
  });
  return points;
}

// In barycentric coordinates of (a, control, b) the quadratic satisfies
// w² = 4uv. Replacing a chord toggles containment within its curved cap.
export function containsPoint(vertices: readonly OutlinePoint[], p: Point) {
  const area = (a: Point, b: Point, q: Point) =>
    (b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x);
  const signs = vertices.map((a, i) => area(a, vertices[(i + 1) % 3], p));
  let inside = !(signs.some((v) => v < -1e-9) && signs.some((v) => v > 1e-9));
  for (const [i, a] of vertices.entries()) {
    const c = a.control;
    if (!c) continue;
    const b = vertices[(i + 1) % 3];
    const d = area(a, c, b);
    const u = area(c, b, p) / d,
      v = area(a, c, p) / d,
      w = -signs[i] / d;
    if (u < 0 || v < 0 || w < 0) continue;
    const diff = w * w - 4 * u * v;
    if (Math.abs(diff) < 1e-12) return true;
    if (diff < 0) {
      if (w === 0) return area(a, b, c) * area(a, b, vertices[(i + 2) % 3]) < 0;
      inside = !inside;
    }
  }
  return inside;
}

export function distanceSquared(p: Point, a: OutlinePoint, b: Point) {
  const x = a.x - p.x,
    y = a.y - p.y;
  const c = a.control;
  if (!c) {
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const t = Math.max(
      0,
      Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy) || 0),
    );
    return (x + t * dx) ** 2 + (y + t * dy) ** 2;
  }
  const dx = 2 * (c.x - a.x),
    dy = 2 * (c.y - a.y);
  const ex = b.x - a.x - dx,
    ey = b.y - a.y - dy;
  const dist = (t: number) =>
    (x + t * (dx + t * ex)) ** 2 + (y + t * (dy + t * ey)) ** 2;
  // Split the cubic derivative at its turning points, then bisect each minimum.
  const A = 2 * (ex * ex + ey * ey),
    B = 3 * (dx * ex + dy * ey),
    C = dx * dx + dy * dy + 2 * (x * ex + y * ey);
  const slope = (t: number) => ((A * t + B) * t + C) * t + x * dx + y * dy;
  const root = Math.sqrt(B * B - 3 * A * C);
  const cuts = [
    0,
    ...[(-B - root) / (3 * A), (-B + root) / (3 * A)].filter(
      (t) => t > 0 && t < 1,
    ),
    1,
  ];
  let best = Math.min(dist(0), dist(1));
  for (let i = 1; i < cuts.length; i++) {
    let lo = cuts[i - 1],
      hi = cuts[i];
    if (slope(lo) > 0 || slope(hi) < 0) continue;
    for (let n = 0; n < 54; n++) {
      const mid = (lo + hi) / 2;
      if (slope(mid) < 0) lo = mid;
      else hi = mid;
    }
    best = Math.min(best, dist(hi));
  }
  return best;
}
