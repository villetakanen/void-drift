import {
  type CollisionPose,
  type CollisionShape,
  interpolate,
  surfaceClearance,
  sweepContact,
} from "./collision-geometry";

/** Find a new strike after the material has cleared by at least 0.1 u. */
export function sweepFreshContact(
  a: CollisionShape,
  a0: CollisionPose,
  a1: CollisionPose,
  b: CollisionShape,
  b0: CollisionPose,
  b1: CollisionPose,
): ReturnType<typeof sweepContact> {
  const dx = a1.x - a0.x - (b1.x - b0.x);
  const dy = a1.y - a0.y - (b1.y - b0.y);
  const da = a.pieces ? Math.abs(a1.rotation - a0.rotation) : 0;
  const db = b.pieces ? Math.abs(b1.rotation - b0.rotation) : 0;
  const speed = Math.hypot(dx, dy) + a.radius * da + b.radius * db;
  if (speed < 0.2 - 2e-10) return;

  // Interpolating the local points at two contacts stays inside each convex
  // shape. Their rotation adds at most r * angle / 2 of separation per shape.
  if (
    (a.pieces?.length ?? 1) === 1 &&
    (b.pieces?.length ?? 1) === 1 &&
    (a.radius * da + b.radius * db) / 2 < 0.1 - 1e-10
  )
    return;

  const clearance = (t: number) =>
    surfaceClearance(a, interpolate(a0, a1, t), b, interpolate(b0, b1, t), 0.1);
  // The intersection of the endpoint cones bounds the best possible gap in
  // each span. Sample there, then visit the earlier span first.
  const threshold = 0.1 - 1e-10;
  const middleGap = clearance(0.5);
  let cleared: number | undefined = middleGap >= threshold ? 0.5 : undefined;
  const stack: [number, number, number, number][] = [
    [0.5, 1, middleGap, clearance(1)],
    [0, 0.5, clearance(0), middleGap],
  ];
  let remaining = 1024;
  while (stack.length && remaining-- > 0) {
    const [lo, hi, leftGap, rightGap] = stack.pop() as [
      number,
      number,
      number,
      number,
    ];
    // An earlier clearance and subsequent contact need another 0.2 u of
    // surface travel before the already-confirmed clearance.
    if (cleared !== undefined && speed * (cleared - lo) < 0.2 - 2e-10) continue;
    if (leftGap >= threshold) {
      cleared = lo;
      continue;
    }
    if (rightGap >= threshold) cleared = Math.min(cleared ?? hi, hi);
    const width = hi - lo;
    const upper = (leftGap + rightGap + speed * width) / 2;
    if (upper < threshold) continue;
    const t = Math.max(
      lo,
      Math.min(hi, (lo + hi) / 2 + (rightGap - leftGap) / (2 * speed)),
    );
    if (t <= lo || t >= hi) continue;
    const gap = clearance(t);
    if (gap >= threshold) cleared = Math.min(cleared ?? t, t);
    stack.push([t, hi, gap, rightGap], [lo, t, leftGap, gap]);
  }
  if (cleared === undefined) return;
  const hit = sweepContact(
    a,
    interpolate(a0, a1, cleared),
    a1,
    b,
    interpolate(b0, b1, cleared),
    b1,
  );
  if (hit) return { ...hit, t: cleared + (1 - cleared) * hit.t };
}
