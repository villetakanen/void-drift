import { rootsInUnit } from "./bezier";
import type {
  FaceCurve,
  Model,
  ModelFace,
  ModelNode,
  Vertex,
} from "./model-schema";

type Point = Pick<Vertex, "x" | "y">;
const sub = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y });
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;

export function curveControl(
  curve: FaceCurve,
  nodes: readonly ModelNode[],
  second = false,
): Vertex {
  const handle = second ? curve.second : curve;
  if (!handle) throw new Error("Missing second handle");
  const s = nodes.find((n) => n.id === (second ? curve.corner : curve.smooth)),
    g = nodes.find((n) => n.id === handle.guide);
  if (!s || !g) throw new Error("Missing curve guide or endpoint");
  return {
    x: s.x + handle.reach * (s.x - g.x),
    y: s.y + handle.reach * (s.y - g.y),
    z: 0,
  };
}

export function cubicReachLimits(
  curve: FaceCurve,
  nodes: readonly ModelNode[],
): [number, number] {
  const [a, b, g, h] = [
    curve.smooth,
    curve.corner,
    curve.guide,
    curve.second?.guide,
  ].map((id) => nodes.find((n) => n.id === id));
  if (!a || !b || !g || !h) return [0, 0];
  const chord = sub(b, a),
    u = sub(a, g),
    v = sub(b, h);
  const length = (p: Point) => Math.hypot(p.x, p.y);
  const caps: [number, number] = [
    length(chord) / length(u),
    length(chord) / length(v),
  ];
  const det = cross(u, v);
  if (Math.abs(det) <= 1e-8 * length(u) * length(v)) return caps;
  const r = cross(chord, v) / det,
    t = cross(chord, u) / det;
  return r > 0 && t > 0 && r < caps[0] && t < caps[1] ? [r, t] : caps;
}

export function sameEdge(c: FaceCurve, a: string, b: string) {
  return (
    (c.smooth === a && c.corner === b) || (c.corner === a && c.smooth === b)
  );
}
function owners(model: Model, a: string, b: string) {
  return model.faces.filter((f) => f.nodes.includes(a) && f.nodes.includes(b));
}
export function mirror(model: Model, c: FaceCurve) {
  const twin = (id: string) =>
    model.nodes.find((n) => n.id === id)?.mirror ?? id;
  return {
    smooth: twin(c.smooth),
    corner: twin(c.corner),
    guide: twin(c.guide),
    reach: c.reach,
    ...(c.second && {
      second: { guide: twin(c.second.guide), reach: c.second.reach },
    }),
  };
}
function boundaryGuides(model: Model, smooth: string, corner: string) {
  const counts = new Map<string, number>();
  for (const face of model.faces) {
    if (!face.nodes.includes(smooth)) continue;
    for (const id of face.nodes)
      if (id !== smooth) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const guides = [...counts].filter(
    ([id, count]) => id !== corner && count === 1,
  );
  if (counts.get(corner) !== 1) return [];
  return guides
    .map(([guide]) => guide)
    .filter((guide) => {
      if (
        model.faces.some((f) =>
          f.curves?.some((c) => sameEdge(c, smooth, guide)),
        )
      )
        return false;
      const [s, e, g] = [smooth, corner, guide].map((id) =>
        model.nodes.find((n) => n.id === id),
      );
      return !!(s && e && g && cross(sub(s, g), sub(e, s)) !== 0);
    });
}

export { boundaryGuides };

function boundaryGuide(model: Model, smooth: string, corner: string) {
  const guides = boundaryGuides(model, smooth, corner);
  return guides.length === 1 ? guides[0] : null;
}

export function curveTarget(
  model: Model,
  smooth: string,
  corner: string,
): FaceCurve | null {
  const guide = boundaryGuide(model, smooth, corner);
  if (!guide) return null;
  const target = { smooth, corner, guide, reach: 1 };
  const twin = mirror(model, target);
  if (
    sameEdge(twin, smooth, corner) ||
    sameEdge(twin, smooth, guide) ||
    boundaryGuide(model, twin.smooth, twin.corner) !== twin.guide
  )
    return null;
  for (const face of model.faces)
    for (const c of face.curves ?? []) {
      if (
        [target, twin].some(
          (t) =>
            sameEdge(t, c.smooth, c.corner) ||
            sameEdge(t, c.smooth, c.guide) ||
            (c.second && sameEdge(t, c.corner, c.second.guide)),
        )
      )
        return null;
    }
  return target;
}

export function withinCurveBounds(a: number, b: number, c: number) {
  // With endpoints in ±64, a control beyond ±192 puts even the midpoint
  // outside ±64. Reject it before doubling the control can overflow.
  if (!Number.isFinite(b) || Math.abs(b) > 192) return false;
  if (Math.abs(b) <= 64) return true;
  const t = (a - b) / (a - 2 * b + c);
  return Math.abs((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c) <= 64;
}

export function curveProblem(model: Model, face: ModelFace): string | null {
  for (const c of face.curves ?? []) {
    const { smooth, corner, guide, reach } = c;
    if (
      !Number.isFinite(reach) ||
      reach <= 0 ||
      smooth === corner ||
      owners(model, smooth, corner)[0] !== face ||
      face.curves?.filter((t) => sameEdge(t, smooth, corner)).length !== 1 ||
      !boundaryGuides(model, smooth, corner).includes(guide) ||
      (c.second &&
        (!Number.isFinite(c.second.reach) ||
          c.second.reach <= 0 ||
          !boundaryGuides(model, corner, smooth).includes(c.second.guide)))
    )
      return "Invalid curve edge or straight guide";
    const twin = mirror(model, c);
    if (
      !owners(model, twin.smooth, twin.corner).some((f) =>
        f.curves?.some(
          (t) =>
            t.smooth === twin.smooth &&
            t.corner === twin.corner &&
            t.guide === twin.guide &&
            t.reach === reach &&
            t.second?.guide === twin.second?.guide &&
            t.second?.reach === twin.second?.reach,
        ),
      )
    )
      return "Missing or inconsistent mirror curve";
    const [s, e, v] = [
      smooth,
      corner,
      face.nodes.find((id) => id !== smooth && id !== corner),
    ].map((id) => model.nodes.find((n) => n.id === id));
    if (!s || !e || !v) return "Missing curve node";
    const p = curveControl(c, model.nodes);
    if (
      !c.second &&
      e.mirror === null &&
      s.y !== e.y &&
      (s.y - e.y) * (p.y - e.y) <= 0
    )
      return "Keep the centreline nose pointed";
    const u = sub(e, s),
      w = sub(v, s);
    const height = (point: Point) => {
      const d = sub(point, s);
      return (
        s.z +
        (cross(d, w) * (e.z - s.z) + cross(u, d) * (v.z - s.z)) / cross(u, w)
      );
    };
    const z = height(p);
    if (c.second) {
      const [first, second] = cubicReachLimits(c, model.nodes);
      if (reach > first || c.second.reach > second)
        return "Cubic handle exceeds its reach limit";
      const q = curveControl(c, model.nodes, true);
      if (
        !withinCubicBounds(s.x, p.x, q.x, e.x) ||
        !withinCubicBounds(s.y, p.y, q.y, e.y) ||
        !withinCubicBounds(s.z, z, height(q), e.z)
      )
        return "Curve exceeds the 64 WU coordinate limit";
    } else if (
      !withinCurveBounds(s.x, p.x, e.x) ||
      !withinCurveBounds(s.y, p.y, e.y) ||
      !withinCurveBounds(s.z, z, e.z)
    )
      return "Curve exceeds the 64 WU coordinate limit";
  }
  return null;
}

function withinCubicBounds(a: number, p: number, q: number, e: number) {
  const b = 3 * (p - a),
    c = 3 * (q - 2 * p + a),
    d = e - a - b - c;
  if (![b, c, d].every(Number.isFinite)) return false;
  return rootsInUnit([b, 2 * c, 3 * d]).every(
    (t) => Math.abs(a + t * (b + t * (c + t * d))) <= 64,
  );
}

// Horizontal slices between extrema and crossings preserve boundary order.
type Side = { a: Point; b: Point; c: Point; d: Point };
const zero = { x: 0, y: 0 };
function at({ a, b, c, d }: Side, t: number) {
  return {
    x: a.x + t * (b.x + t * (c.x + t * d.x)),
    y: a.y + t * (b.y + t * (c.y + t * d.y)),
  };
}
export function outlineSides(model: Model, face: ModelFace) {
  const nodes = face.nodes.map(
    (id) => model.nodes.find((n) => n.id === id) as ModelNode,
  );
  return nodes.map((a, i) => {
    const end = nodes[(i + 1) % 3];
    const curve = face.curves?.find((t) => sameEdge(t, a.id, end.id));
    const chord = sub(end, a);
    if (!curve) return { a, b: chord, c: zero, d: zero };
    if (curve.second) {
      const reverse = a.id === curve.corner;
      const p = sub(curveControl(curve, model.nodes, reverse), a);
      const q = sub(curveControl(curve, model.nodes, !reverse), a);
      const b = { x: 3 * p.x, y: 3 * p.y },
        c = { x: 3 * (q.x - 2 * p.x), y: 3 * (q.y - 2 * p.y) };
      return { a, b, c, d: sub(sub(chord, b), c) };
    }
    const d = sub(curveControl(curve, model.nodes), a);
    const b = { x: 2 * d.x, y: 2 * d.y };
    return { a, b, c: sub(chord, b), d: zero };
  });
}

const roots = (p: number[]) => rootsInUnit(p, true);

function product(a: number[], b: number[]): number[] {
  const out = Array<number>(a.length + b.length - 1).fill(0);
  for (const [i, x] of a.entries())
    for (const [j, y] of b.entries()) out[i + j] += x * y;
  return out;
}

function cubicCrossings(s: Side, q: Side, terms: Point[]) {
  // The Bézout determinant of q.x(u)-s.x(t), q.y(u)-s.y(t)
  // vanishes at crossings. Its symmetric rows are [A,B,C], [B,D,E], [C,E,F].
  const column = (v: Point) => terms.map((r) => cross(v, r));
  const A = column(q.b),
    B = column(q.c),
    C = column(q.d);
  const D = [...C];
  D[0] += cross(q.b, q.c);
  const E = cross(q.b, q.d),
    F = cross(q.c, q.d);
  const poly = product(product(C, C), D).map((v) => -v);
  for (const [factors, scale] of [
    [product(A, D), F],
    [product(B, C), 2 * E],
    [A, -E * E],
    [product(B, B), -F],
  ] as const)
    factors.forEach((v, i) => {
      poly[i] += v * scale;
    });
  const axis = Math.abs(q.d.x) > Math.abs(q.d.y) ? "x" : "y";
  return roots(poly).flatMap((t) => {
    const p = at(s, t);
    return roots([
      q.a[axis] - p[axis],
      q.b[axis],
      q.c[axis],
      q.d[axis],
    ]).flatMap((u) => {
      const delta = sub(p, at(q, u));
      return Math.hypot(delta.x, delta.y) < 1e-7 ? [{ p, t, u }] : [];
    });
  });
}

function crossings(s: Side, q: Side): { p: Point; t: number; u: number }[] {
  const terms = [sub(s.a, q.a), s.b, s.c, s.d];
  if (q.d.x || q.d.y) {
    if (!s.d.x && !s.d.y)
      return crossings(q, s).map(({ p, t, u }) => ({ p, t: u, u: t }));
    return cubicCrossings(s, q, terms);
  }
  const det = cross(q.b, q.c);
  if (!det) {
    return roots(terms.map((v) => cross(v, q.b))).flatMap((t) => {
      const p = at(s, t),
        d = sub(p, q.a);
      const u = Math.abs(q.b.x) > Math.abs(q.b.y) ? d.x / q.b.x : d.y / q.b.y;
      return u >= 0 && u <= 1 ? [{ p, t, u }] : [];
    });
  }
  // In the basis (B,C) of q, the coordinates of a point on q are (u,u²).
  const linear = terms.map((v) => cross(v, q.c));
  const poly = [...terms.map((v) => -det * cross(q.b, v)), 0, 0, 0];
  for (let i = 0; i < terms.length; i++)
    for (let j = 0; j < terms.length; j++) poly[i + j] += linear[i] * linear[j];
  return roots(poly).flatMap((t) => {
    const p = at(s, t),
      u = cross(sub(p, q.a), q.c) / det;
    return u >= 0 && u <= 1 ? [{ p, t, u }] : [];
  });
}

export function simpleOutline(sides: Side[]) {
  for (let i = 0; i < 3; i++) {
    const a = sides[i],
      b = sides[(i + 1) % 3];
    // Divide P(t)-P(u) by t-u and solve for t+u and t*u.
    // Equal interior roots give a stationary cusp.
    const det = cross(a.c, a.d);
    if (det) {
      const sum = -cross(a.b, a.d) / det;
      const discriminant = (4 * cross(a.b, a.c)) / det - 3 * sum * sum;
      if (
        discriminant >= 0 &&
        sum >= Math.sqrt(discriminant) &&
        sum + Math.sqrt(discriminant) <= 2
      )
        return false;
    }
    if (crossings(a, b).some(({ t, u }) => t < 1 - 1e-8 || u > 1e-8))
      return false;
  }
  return true;
}

function slice(sides: Side[], y: number) {
  const xs = sides.flatMap((s) =>
    roots([s.a.y - y, s.b.y, s.c.y, s.d.y]).map((t) => at(s, t).x),
  );
  return xs.sort((a, b) => a - b);
}
export function outlinesOverlap(a: Side[], b: Side[]) {
  const levels: number[] = [];
  for (const s of [...a, ...b]) {
    levels.push(s.a.y);
    for (const t of roots([s.b.y, 2 * s.c.y, 3 * s.d.y]))
      if (t > 0 && t < 1) levels.push(at(s, t).y);
  }
  for (const s of a)
    for (const q of b) for (const { p } of crossings(s, q)) levels.push(p.y);
  levels.sort((a, b) => a - b);
  for (let k = 1; k < levels.length; k++) {
    if (levels[k] - levels[k - 1] <= 1e-12) continue;
    const y = (levels[k] + levels[k - 1]) / 2;
    const left = slice(a, y),
      right = slice(b, y);
    for (let i = 1; i < left.length; i += 2)
      for (let j = 1; j < right.length; j += 2) {
        if (
          Math.min(left[i], right[j]) - Math.max(left[i - 1], right[j - 1]) >
          1e-12
        )
          return true;
      }
  }
  return false;
}
