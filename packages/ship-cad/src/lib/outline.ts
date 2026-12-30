import { cubic, derivative, evaluate, rootsInUnit } from "./bezier";
import type { CadPoint2D as Point, ResolvedFace } from "./model";
import type { Vertex } from "./model-schema";

// A control belongs to the segment leaving this vertex, including the closing edge.
export type OutlinePoint = Point & { control?: Point; control2?: Point };
export type FaceVertex = Vertex & { control?: Vertex; control2?: Vertex };

export function traceOutline(
  ctx: Pick<
    CanvasPath,
    "moveTo" | "lineTo" | "closePath" | "quadraticCurveTo" | "bezierCurveTo"
  >,
  loop: readonly OutlinePoint[],
) {
  ctx.moveTo(loop[0].x, loop[0].y);
  loop.forEach(({ control, control2 }, i) => {
    const b = loop[(i + 1) % loop.length];
    if (control && control2)
      ctx.bezierCurveTo(control.x, control.y, control2.x, control2.y, b.x, b.y);
    else if (control) ctx.quadraticCurveTo(control.x, control.y, b.x, b.y);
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
  loop.forEach(({ control, control2 }, i) => {
    if (control && control2)
      data += ` C ${pair(control)} ${pair(control2)} ${pair(loop[(i + 1) % loop.length])}`;
    else if (control)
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
    const coefficients = (axis: keyof Vertex) =>
      segment(a[axis], c[axis], a.control2?.[axis], b[axis]);
    const x = coefficients("x"),
      y = coefficients("y"),
      z = coefficients("z");
    for (const axis of [x, y, z]) {
      for (const t of rootsInUnit(derivative(axis))) {
        points.push({
          x: evaluate(x, t),
          y: evaluate(y, t),
          z: evaluate(z, t),
        });
      }
    }
  });
  return points;
}

function segment(
  a: number,
  c: number | undefined,
  d: number | undefined,
  b: number,
) {
  if (c === undefined) return [a, b - a];
  return d === undefined ? [a, 2 * (c - a), a - 2 * c + b] : cubic(a, c, d, b);
}

// Count crossings of the rightward ray on Y-monotone pieces. Half-open
// intervals count a shared endpoint once and a tangency zero or twice.
export function containsPoint(vertices: readonly OutlinePoint[], p: Point) {
  let inside = false;
  for (const [i, a] of vertices.entries()) {
    const b = vertices[(i + 1) % vertices.length];
    if (distanceSquared(p, a, b) <= 1e-20) return true;
    if (!a.control) {
      if (
        a.y > p.y !== b.y > p.y &&
        a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y) > p.x
      )
        inside = !inside;
      continue;
    }
    const y = segment(a.y, a.control.y, a.control2?.y, b.y);
    const cuts = [0, ...rootsInUnit(derivative(y)), 1];
    const x = segment(a.x, a.control.x, a.control2?.x, b.x);
    for (let j = 1; j < cuts.length; j++) {
      let lo = cuts[j - 1],
        hi = cuts[j];
      const above = evaluate(y, lo) > p.y;
      if (above === (hi === 1 ? b.y : evaluate(y, hi)) > p.y) continue;
      for (let n = 0; n < 54; n++) {
        const mid = (lo + hi) / 2;
        if (evaluate(y, mid) > p.y === above) lo = mid;
        else hi = mid;
      }
      if (evaluate(x, hi) > p.x) inside = !inside;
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
  const px = segment(a.x, c.x, a.control2?.x, b.x);
  const py = segment(a.y, c.y, a.control2?.y, b.y);
  px[0] = x;
  py[0] = y;
  // Half the derivative of squared distance is the dot product of
  // displacement and tangent, a quintic for a cubic segment.
  const slope = Array<number>(2 * px.length - 2).fill(0);
  for (const axis of [px, py]) {
    const tangent = derivative(axis);
    axis.forEach((v, i) => {
      tangent.forEach((d, j) => {
        slope[i + j] += v * d;
      });
    });
  }
  return Math.min(
    ...[0, ...rootsInUnit(slope), 1].map(
      (t) => evaluate(px, t) ** 2 + evaluate(py, t) ** 2,
    ),
  );
}
