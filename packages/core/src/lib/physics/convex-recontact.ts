import type {
  CollisionPose,
  CollisionShape,
  staticContact,
} from "./collision-geometry";

const TIME_EPS = 1e-10;
type Vertex = readonly [number, number];

/** Find a new contact after all candidate convex pairs have separated. */
export function convexRecontact(
  a: CollisionShape,
  a0: CollisionPose,
  a1: CollisionPose,
  b: CollisionShape,
  b0: CollisionPose,
  b1: CollisionPose,
  contactAt: (t: number) => ReturnType<typeof staticContact>,
  EPS: number,
  sweepFrom: (t: number) => ReturnType<typeof staticContact>,
): ReturnType<typeof staticContact> {
  const roots = [0, 1];
  // The interpolation error of a chord is at most M * width² / 8.
  function collect(f: (t: number) => number, bound: number) {
    const solve = (lo: number, hi: number, flo: number) => {
      for (let i = 0; i < 40 && hi - lo > TIME_EPS; i++) {
        const mid = (lo + hi) / 2;
        const fm = f(mid);
        if (fm > 0 === flo > 0) {
          lo = mid;
          flo = fm;
        } else hi = mid;
      }
      roots.push((lo + hi) / 2);
    };
    let budget = 4096;
    function visit(
      lo: number,
      hi: number,
      fl: number,
      fh: number,
      depth: number,
    ) {
      budget--;
      const width = hi - lo;
      const slope = (fh - fl) / width;
      if (fl === 0) roots.push(lo);
      if (fh === 0) roots.push(hi);
      if (Math.abs(slope) > (bound * width) / 2) {
        if (fl * fh < 0) solve(lo, hi, fl);
        return;
      }
      if (
        fl * fh > 0 &&
        Math.min(Math.abs(fl), Math.abs(fh)) > (bound * width * width) / 8
      )
        return;
      const mid = (lo + hi) / 2;
      const fm = f(mid);
      // Below floating-point resolution further subdivision cannot reliably locate a transition.
      const roundoff =
        Number.EPSILON *
        16 *
        Math.max(1, Math.abs(fl), Math.abs(fh), Math.abs(fm));
      if (
        (bound * width * width) / 8 <= roundoff &&
        Math.max(fl, fh, fm) - Math.min(fl, fh, fm) <= roundoff
      )
        return;
      if (budget <= 0 || depth >= 24 || width <= TIME_EPS) {
        // Retain unresolved intervals for the actual contact predicate below.
        roots.push(lo, mid, hi);
        if (fl * fm < 0) solve(lo, mid, fl);
        if (fm * fh < 0) solve(mid, hi, fm);
        if (Math.abs(fm) < 1e-12) roots.push(mid);
        return;
      }
      visit(lo, mid, fl, fm, depth + 1);
      visit(mid, hi, fm, fh, depth + 1);
    }
    visit(0, 1, f(0), f(1), 0);
  }

  function edges(
    polygon: CollisionShape,
    p0: CollisionPose,
    p1: CollisionPose,
    other: CollisionShape,
    q0: CollisionPose,
    q1: CollisionPose,
  ) {
    if (!polygon.pieces) return;
    const dx = q0.x - p0.x,
      dy = q0.y - p0.y;
    const vx = q1.x - q0.x - (p1.x - p0.x);
    const vy = q1.y - q0.y - (p1.y - p0.y);
    const wp = p1.rotation - p0.rotation;
    const wq = q1.rotation - q0.rotation;
    const maxDelta = Math.max(Math.hypot(dx, dy), Math.hypot(dx + vx, dy + vy));
    const vertices: readonly Vertex[] = other.pieces?.[0] ?? [[0, 0]];
    for (const piece of polygon.pieces) {
      const area = piece.reduce((sum, point, i) => {
        const next = piece[(i + 1) % piece.length];
        return sum + point[0] * next[1] - next[0] * point[1];
      }, 0);
      const winding = area >= 0 ? 1 : -1;
      for (let i = 0; i < piece.length; i++) {
        const u = piece[i],
          v = piece[(i + 1) % piece.length];
        const length = Math.hypot(v[0] - u[0], v[1] - u[1]);
        if (!length) continue;
        const nx = (winding * (v[1] - u[1])) / length,
          ny = (winding * (u[0] - v[0])) / length;
        const features = vertices.map((vertex) => {
          const radius = Math.hypot(vertex[0], vertex[1]);
          const bound =
            wp * wp * maxDelta +
            2 * Math.abs(wp) * Math.hypot(vx, vy) +
            (wq - wp) ** 2 * radius;
          const projection = (t: number) => {
            const angle = p0.rotation + wp * t;
            const c = Math.cos(angle),
              s = Math.sin(angle);
            const relative = q0.rotation - p0.rotation + (wq - wp) * t;
            const rc = Math.cos(relative),
              rs = Math.sin(relative);
            const x =
              c * (dx + vx * t) +
              s * (dy + vy * t) +
              rc * vertex[0] -
              rs * vertex[1] -
              u[0];
            const y =
              -s * (dx + vx * t) +
              c * (dy + vy * t) +
              rs * vertex[0] +
              rc * vertex[1] -
              u[1];
            return x * nx + y * ny;
          };
          return {
            projection,
            bound,
            start: projection(0),
            end: projection(1),
          };
        });
        // An edge cannot separate the polygons if any opposing vertex stays inward.
        if (
          other.pieces &&
          features.some(
            ({ start, end, bound }) => Math.max(start, end) + bound / 8 < EPS,
          )
        )
          continue;
        const offset = other.pieces ? EPS : other.radius + EPS;
        for (const { projection, bound } of features)
          collect((t) => projection(t) - offset, bound);
      }
    }
    if (other.pieces) return;
    for (const piece of polygon.pieces)
      for (const vertex of piece) {
        const r = Math.hypot(vertex[0], vertex[1]);
        const speed = Math.hypot(vx, vy) + Math.abs(wp) * r;
        const maxPosition = maxDelta + r;
        const bound = 2 * (speed * speed + maxPosition * wp * wp * r);
        const radius = other.radius + EPS;
        collect((t) => {
          const angle = p0.rotation + wp * t;
          const x =
            dx +
            vx * t -
            Math.cos(angle) * vertex[0] +
            Math.sin(angle) * vertex[1];
          const y =
            dy +
            vy * t -
            Math.sin(angle) * vertex[0] -
            Math.cos(angle) * vertex[1];
          return x * x + y * y - radius * radius;
        }, bound);
      }
  }
  for (const pieceA of a.pieces ?? [undefined])
    for (const pieceB of b.pieces ?? [undefined]) {
      const pa = pieceA ? { ...a, pieces: [pieceA] } : a;
      const pb = pieceB ? { ...b, pieces: [pieceB] } : b;
      edges(pa, a0, a1, pb, b0, b1);
      edges(pb, b0, b1, pa, a0, a1);
    }
  roots.sort((x, y) => x - y);
  let gap = false;
  let gapTime = 0;
  for (let i = 0; i < roots.length - 1; i++) {
    const lo = roots[i],
      hi = roots[i + 1];
    if (gap) {
      const hit = contactAt(lo);
      if (hit) return sweepFrom(gapTime) ?? { ...hit, t: lo, depth: 0 };
    }
    if (hi - lo < TIME_EPS) continue;
    const mid = (lo + hi) / 2;
    const contact = contactAt(mid);
    if (!contact) {
      gap = true;
      gapTime = mid;
    } else if (gap) {
      let left = lo,
        right = mid;
      // Refine against the actual SAT predicate, including its tolerance.
      for (let j = 0; j < 40 && right - left > TIME_EPS; j++) {
        const t = (left + right) / 2;
        if (contactAt(t)) right = t;
        else left = t;
      }
      const hit = contactAt(right) ?? contact;
      return sweepFrom(gapTime) ?? { ...hit, t: right, depth: 0 };
    }
  }
  if (gap) {
    const hit = contactAt(1);
    if (hit) return sweepFrom(gapTime) ?? { ...hit, t: 1, depth: 0 };
  }
}
