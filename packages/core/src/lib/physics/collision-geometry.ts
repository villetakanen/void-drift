import { z } from "zod";

const PointSchema = z
  .tuple([z.number().finite(), z.number().finite()])
  .readonly();
export const CollisionShapeSchema = z.object({
  radius: z.number().finite().nonnegative(),
  pieces: z
    .array(z.array(PointSchema).min(3).readonly())
    .min(1)
    .readonly()
    .optional(),
});
export const CollisionPoseSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  rotation: z.number().finite(),
});
export type CollisionShape = z.infer<typeof CollisionShapeSchema>;
export type CollisionPose = z.infer<typeof CollisionPoseSchema>;
type Point = { x: number; y: number };
type Part = { points?: Point[]; center: Point; radius: number };
const EPS = 1e-6;
type PieceBound = { x: number; y: number; radius: number };
const pieceBounds = new WeakMap<CollisionShape, PieceBound[]>();
function bounds(shape: CollisionShape): PieceBound[] {
  let result = pieceBounds.get(shape);
  if (!result) {
    result = shape.pieces?.map((piece) => {
      const x = piece.reduce((sum, p) => sum + p[0], 0) / piece.length;
      const y = piece.reduce((sum, p) => sum + p[1], 0) / piece.length;
      return {
        x,
        y,
        radius: Math.max(...piece.map((p) => Math.hypot(p[0] - x, p[1] - y))),
      };
    }) ?? [{ x: 0, y: 0, radius: shape.radius }];
    pieceBounds.set(shape, result);
  }
  return result;
}
function boundPath(
  bound: PieceBound,
  from: CollisionPose,
  to: CollisionPose,
  c0: number,
  s0: number,
  c1: number,
  s1: number,
) {
  const transform = (pose: CollisionPose, c: number, s: number) => ({
    x: pose.x + bound.x * c - bound.y * s,
    y: pose.y + bound.x * s + bound.y * c,
  });
  return {
    from: transform(from, c0, s0),
    to: transform(to, c1, s1),
    radius:
      bound.radius +
      Math.min(2, Math.abs(to.rotation - from.rotation)) *
        Math.hypot(bound.x, bound.y),
  };
}

function part(shape: CollisionShape, pose: CollisionPose, index: number): Part {
  const center = { x: pose.x, y: pose.y };
  if (!shape.pieces) return { center, radius: shape.radius };
  const c = Math.cos(pose.rotation),
    s = Math.sin(pose.rotation);
  return {
    center,
    radius: 0,
    points: shape.pieces[index].map(([x, y]) => ({
      x: pose.x + x * c - y * s,
      y: pose.y + x * s + y * c,
    })),
  };
}
function parts(shape: CollisionShape, pose: CollisionPose): Part[] {
  const center = { x: pose.x, y: pose.y };
  if (!shape.pieces) return [{ center, radius: shape.radius }];
  const c = Math.cos(pose.rotation),
    s = Math.sin(pose.rotation);
  return shape.pieces.map((piece) => ({
    center,
    radius: 0,
    points: piece.map(([x, y]) => ({
      x: pose.x + x * c - y * s,
      y: pose.y + x * s + y * c,
    })),
  }));
}
function projection(p: Part, nx: number, ny: number): [number, number] {
  if (!p.points) {
    const v = p.center.x * nx + p.center.y * ny;
    return [v - p.radius, v + p.radius];
  }
  let lo = Infinity,
    hi = -Infinity;
  for (const v of p.points) {
    const d = v.x * nx + v.y * ny;
    lo = Math.min(lo, d);
    hi = Math.max(hi, d);
  }
  return [lo, hi];
}
// A separating axis beyond all remaining travel rules out this piece pair.
function separation(a: Part, b: Part, maxTravel = Infinity) {
  let gap = -Infinity,
    nx = 1,
    ny = 0;
  function axis(x: number, y: number) {
    const len = Math.hypot(x, y);
    if (len < 1e-12) return;
    x /= len;
    y /= len;
    const [amin, amax] = projection(a, x, y),
      [bmin, bmax] = projection(b, x, y);
    if (bmin - amax > gap) {
      gap = bmin - amax;
      nx = x;
      ny = y;
    }
    if (amin - bmax > gap) {
      gap = amin - bmax;
      nx = -x;
      ny = -y;
    }
  }
  function edges(p: Part) {
    if (!p.points) return;
    for (let i = 0; i < p.points.length; i++) {
      const u = p.points[i],
        v = p.points[(i + 1) % p.points.length];
      axis(v.y - u.y, u.x - v.x);
      if (gap > maxTravel + EPS) return;
    }
  }
  edges(a);
  if (gap > maxTravel + EPS) return { gap, nx, ny };
  edges(b);
  if (gap > maxTravel + EPS) return { gap, nx, ny };
  if (!a.points && !b.points)
    axis(b.center.x - a.center.x, b.center.y - a.center.y);
  if (!a.points && b.points)
    for (const p of b.points) axis(p.x - a.center.x, p.y - a.center.y);
  if (!b.points && a.points)
    for (const p of a.points) axis(b.center.x - p.x, b.center.y - p.y);
  if (gap === -Infinity) {
    nx = 1;
    ny = 0;
    gap = -(a.radius + b.radius);
  }
  return { gap, nx, ny };
}
function feature(p: Part, nx: number, ny: number, sign: number) {
  if (!p.points) {
    const x = p.center.x + sign * nx * p.radius,
      y = p.center.y + sign * ny * p.radius;
    return {
      plane: x * nx + y * ny,
      lo: -x * ny + y * nx,
      hi: -x * ny + y * nx,
    };
  }
  let best = -Infinity,
    lo = Infinity,
    hi = -Infinity;
  for (const v of p.points) {
    const d = sign * (v.x * nx + v.y * ny),
      tangent = -v.x * ny + v.y * nx;
    if (d > best + EPS) {
      best = d;
      lo = tangent;
      hi = tangent;
    } else if (d >= best - EPS) {
      lo = Math.min(lo, tangent);
      hi = Math.max(hi, tangent);
    }
  }
  return { plane: sign * best, lo, hi };
}
function interpolate(
  a: CollisionPose,
  b: CollisionPose,
  t: number,
): CollisionPose {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    rotation: a.rotation + (b.rotation - a.rotation) * t,
  };
}

function edgeProjection(x: number, y: number, a: Point, b: Point): number {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  return Math.max(
    0,
    Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)),
  );
}

/** Minimum distance between the material of two shapes. */
export function surfaceClearance(
  a: CollisionShape,
  ap: CollisionPose,
  b: CollisionShape,
  bp: CollisionPose,
): number {
  const aa = parts(a, ap),
    bb = parts(b, bp);
  let minimum = Infinity;
  const pointEdgeDistance = (p: Point, u: Point, v: Point) => {
    const dx = v.x - u.x,
      dy = v.y - u.y;
    const t = edgeProjection(p.x, p.y, u, v);
    return Math.hypot(p.x - u.x - t * dx, p.y - u.y - t * dy);
  };
  for (const pa of aa)
    for (const pb of bb) {
      if (!pa.points && !pb.points) {
        minimum = Math.min(
          minimum,
          Math.max(
            0,
            Math.hypot(pa.center.x - pb.center.x, pa.center.y - pb.center.y) -
              pa.radius -
              pb.radius,
          ),
        );
        continue;
      }
      if (separation(pa, pb).gap <= 0) return 0;
      const verticesToEdges = (vertices: Point[], polygon: Point[]) => {
        for (const p of vertices)
          for (let i = 0; i < polygon.length; i++)
            minimum = Math.min(
              minimum,
              pointEdgeDistance(
                p,
                polygon[i],
                polygon[(i + 1) % polygon.length],
              ),
            );
      };
      if (pa.points && pb.points) {
        verticesToEdges(pa.points, pb.points);
        verticesToEdges(pb.points, pa.points);
      } else {
        const polygon = pa.points ?? pb.points;
        if (!polygon) continue;
        const circle = pa.points ? pb : pa;
        let distance = Infinity;
        for (let i = 0; i < polygon.length; i++)
          distance = Math.min(
            distance,
            pointEdgeDistance(
              circle.center,
              polygon[i],
              polygon[(i + 1) % polygon.length],
            ),
          );
        minimum = Math.min(minimum, Math.max(0, distance - circle.radius));
      }
    }
  return minimum;
}
/** Earliest contact of two translating and rotating shapes, with normal from A to B. */
export function sweepContact(
  a: CollisionShape,
  a0: CollisionPose,
  a1: CollisionPose,
  b: CollisionShape,
  b0: CollisionPose,
  b1: CollisionPose,
):
  | { t: number; nx: number; ny: number; x: number; y: number; depth: number }
  | undefined {
  const dx = a1.x - a0.x - (b1.x - b0.x),
    dy = a1.y - a0.y - (b1.y - b0.y);
  const ox = a0.x - b0.x,
    oy = a0.y - b0.y,
    v2 = dx * dx + dy * dy;
  const near = v2 ? Math.max(0, Math.min(1, -(ox * dx + oy * dy) / v2)) : 0;
  if (Math.hypot(ox + dx * near, oy + dy * near) > a.radius + b.radius + EPS)
    return;
  if (!a.pieces && !b.pieces) {
    const radius = a.radius + b.radius,
      c = ox * ox + oy * oy - radius * radius;
    const discriminant = (ox * dx + oy * dy) ** 2 - v2 * c;
    const t =
      c <= 0
        ? 0
        : v2 && discriminant >= 0
          ? (-(ox * dx + oy * dy) - Math.sqrt(discriminant)) / v2
          : Infinity;
    if (t < 0 || t > 1) return;
    const ap = interpolate(a0, a1, t),
      bp = interpolate(b0, b1, t);
    const distance = Math.hypot(bp.x - ap.x, bp.y - ap.y),
      nx = distance ? (bp.x - ap.x) / distance : 1,
      ny = distance ? (bp.y - ap.y) / distance : 0;
    return {
      t,
      nx,
      ny,
      x: (ap.x + nx * a.radius + bp.x - nx * b.radius) / 2,
      y: (ap.y + ny * a.radius + bp.y - ny * b.radius) / 2,
      depth: t === 0 ? Math.max(0, radius - distance) : 0,
    };
  }
  const angularSpeed =
    (a.pieces ? Math.abs(a1.rotation - a0.rotation) * a.radius : 0) +
    (b.pieces ? Math.abs(b1.rotation - b0.rotation) * b.radius : 0);
  const maxSpeed = Math.hypot(dx, dy) + angularSpeed;
  const na = a.pieces?.length ?? 1,
    nb = b.pieces?.length ?? 1;
  const paths = (
    shape: CollisionShape,
    from: CollisionPose,
    to: CollisionPose,
  ) => {
    const c0 = Math.cos(from.rotation),
      s0 = Math.sin(from.rotation);
    const c1 = Math.cos(to.rotation),
      s1 = Math.sin(to.rotation);
    return bounds(shape).map((bound) =>
      boundPath(bound, from, to, c0, s0, c1, s1),
    );
  };
  const apaths = paths(a, a0, a1);
  const bpaths = paths(b, b0, b1);
  // Each pair starts at the same poses; transform each piece only once there.
  const initialA: Part[] = [];
  const initialB: Part[] = [];
  let first: ReturnType<typeof sweepPair>;
  function sweepPair(i: number, j: number) {
    let t = 0;
    for (let k = 0; k < 512; k++) {
      let pa: Part;
      let pb: Part;
      if (t === 0) {
        initialA[i] ??= part(a, a0, i);
        initialB[j] ??= part(b, b0, j);
        pa = initialA[i];
        pb = initialB[j];
      } else {
        pa = part(a, interpolate(a0, a1, t), i);
        pb = part(b, interpolate(b0, b1, t), j);
      }
      const { gap, nx, ny } = separation(pa, pb, maxSpeed * (1 - t));
      if (gap <= EPS) {
        const u = feature(pa, nx, ny, 1),
          v = feature(pb, nx, ny, -1);
        const plane = (u.plane + v.plane) / 2;
        const tangent = (Math.max(u.lo, v.lo) + Math.min(u.hi, v.hi)) / 2;
        return {
          t,
          nx,
          ny,
          x: nx * plane - ny * tangent,
          y: ny * plane + nx * tangent,
          depth: t === 0 ? Math.max(0, -gap) : 0,
        };
      }
      const speed = dx * nx + dy * ny + angularSpeed;
      if (speed <= 0 || gap > speed * (1 - t) + EPS) return;
      t += gap / speed;
      if (t > 1) return;
    }
  }
  for (let i = 0; i < na; i++)
    for (let j = 0; j < nb; j++) {
      const aa = apaths[i],
        bb = bpaths[j];
      const x = aa.from.x - bb.from.x,
        y = aa.from.y - bb.from.y;
      const vx = aa.to.x - aa.from.x - (bb.to.x - bb.from.x);
      const vy = aa.to.y - aa.from.y - (bb.to.y - bb.from.y);
      const speed2 = vx * vx + vy * vy;
      const near = speed2
        ? Math.max(0, Math.min(1, -(x * vx + y * vy) / speed2))
        : 0;
      const nearX = x + vx * near,
        nearY = y + vy * near;
      const limit = aa.radius + bb.radius + EPS;
      if (nearX * nearX + nearY * nearY > limit * limit) continue;
      const hit = sweepPair(i, j);
      if (hit && (!first || hit.t < first.t)) {
        // No later piece can precede time zero; retain the first tie.
        if (hit.t === 0) return hit;
        first = hit;
      }
    }
  return first;
}
/** Closest material point; distance is zero for points within the material. */
export function closestSurface(
  shape: CollisionShape,
  pose: CollisionPose,
  x: number,
  y: number,
): { x: number; y: number; distance: number } {
  let result = { x: pose.x, y: pose.y, distance: Infinity };
  for (const part of parts(shape, pose)) {
    if (!part.points) {
      const dx = x - pose.x,
        dy = y - pose.y,
        d = Math.hypot(dx, dy);
      if (d <= part.radius) return { x, y, distance: 0 };
      const distance = d - part.radius;
      if (distance < result.distance)
        result = {
          x: pose.x + (dx / d) * part.radius,
          y: pose.y + (dy / d) * part.radius,
          distance,
        };
      continue;
    }
    let positive = false,
      negative = false;
    for (let i = 0; i < part.points.length; i++) {
      const a = part.points[i],
        b = part.points[(i + 1) % part.points.length],
        dx = b.x - a.x,
        dy = b.y - a.y;
      const cross = dx * (y - a.y) - dy * (x - a.x);
      positive ||= cross > EPS;
      negative ||= cross < -EPS;
      const t = edgeProjection(x, y, a, b);
      const px = a.x + dx * t,
        py = a.y + dy * t,
        distance = Math.hypot(x - px, y - py);
      if (distance < result.distance) result = { x: px, y: py, distance };
    }
    if (!positive || !negative) return { x, y, distance: 0 };
  }
  return result;
}
