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
): Vertex {
  const s = nodes.find((n) => n.id === curve.smooth),
    g = nodes.find((n) => n.id === curve.guide);
  if (!s || !g) throw new Error("Missing curve guide or endpoint");
  return {
    x: s.x + curve.reach * (s.x - g.x),
    y: s.y + curve.reach * (s.y - g.y),
    z: 0,
  };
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
  };
}
function boundaryGuide(model: Model, smooth: string, corner: string) {
  const counts = new Map<string, number>();
  for (const face of model.faces) {
    if (!face.nodes.includes(smooth)) continue;
    for (const id of face.nodes)
      if (id !== smooth) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const guides = [...counts].filter(
    ([id, count]) => id !== corner && count === 1,
  );
  if (counts.get(corner) !== 1 || guides.length !== 1) return null;
  const guide = guides[0][0];
  if (
    model.faces.some((f) => f.curves?.some((c) => sameEdge(c, smooth, guide)))
  )
    return null;
  const [s, e, g] = [smooth, corner, guide].map((id) =>
    model.nodes.find((n) => n.id === id),
  );
  return s && e && g && cross(sub(s, g), sub(e, s)) !== 0 ? guide : null;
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
            sameEdge(t, c.smooth, c.corner) || sameEdge(t, c.smooth, c.guide),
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
      boundaryGuide(model, smooth, corner) !== guide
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
            t.reach === reach,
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
    if (e.mirror === null && s.y !== e.y && (s.y - e.y) * (p.y - e.y) <= 0)
      return "Keep the centreline nose pointed";
    const u = sub(e, s),
      w = sub(v, s),
      d = sub(p, s);
    const z =
      s.z +
      (cross(d, w) * (e.z - s.z) + cross(u, d) * (v.z - s.z)) / cross(u, w);
    if (
      !withinCurveBounds(s.x, p.x, e.x) ||
      !withinCurveBounds(s.y, p.y, e.y) ||
      !withinCurveBounds(s.z, z, e.z)
    )
      return "Curve exceeds the 64 WU coordinate limit";
  }
  return null;
}

// Parametric side A + B t + C t². Horizontal slices between successive
// extrema and crossings have the same ordering of boundary intersections.
type Side = { a: Point; b: Point; c: Point };
function at({ a, b, c }: Side, t: number) {
  return { x: a.x + t * (b.x + t * c.x), y: a.y + t * (b.y + t * c.y) };
}
export function outlineSides(model: Model, face: ModelFace) {
  const nodes = face.nodes.map(
    (id) => model.nodes.find((n) => n.id === id) as ModelNode,
  );
  return nodes.map((a, i) => {
    const end = nodes[(i + 1) % 3];
    const curve = face.curves?.find((t) => sameEdge(t, a.id, end.id));
    const chord = sub(end, a);
    if (!curve) return { a, b: chord, c: { x: 0, y: 0 } };
    const d = sub(curveControl(curve, model.nodes), a);
    const b = { x: 2 * d.x, y: 2 * d.y };
    return { a, b, c: sub(chord, b) };
  });
}

// Isolate polynomial roots on [0,1] by splitting at derivative roots.
// A quadratic against another quadratic has at most four crossings.
function roots(p: number[]): number[] {
  while (p.length && p.at(-1) === 0) p.pop();
  if (p.length < 2) return [];
  if (p.length === 2) {
    const t = -p[0] / p[1];
    return t >= 0 && t <= 1 ? [t] : [];
  }
  const cuts = [0, ...roots(p.slice(1).map((v, i) => v * (i + 1))), 1];
  const value = (t: number) => p.reduceRight((sum, v) => sum * t + v, 0);
  const eps = Number.EPSILON * 16 * Math.max(...p.map(Math.abs));
  const result: number[] = [];
  for (let i = 0; i < cuts.length; i++) {
    let lo = cuts[i],
      hi = cuts[i + 1];
    const left = value(lo);
    if (Math.abs(left) <= eps) result.push(lo);
    if (i === cuts.length - 1 || left * value(hi) >= 0) continue;
    for (let j = 0; j < 55; j++) {
      const mid = (lo + hi) / 2;
      if (left * value(mid) > 0) lo = mid;
      else hi = mid;
    }
    result.push((lo + hi) / 2);
  }
  return result;
}

function crossings(s: Side, q: Side) {
  const terms = [sub(s.a, q.a), s.b, s.c];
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
  const poly = [...terms.map((v) => -det * cross(q.b, v)), 0, 0];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) poly[i + j] += linear[i] * linear[j];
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
    if (crossings(a, b).some(({ t, u }) => t < 1 - 1e-8 || u > 1e-8))
      return false;
  }
  return true;
}

function slice(sides: Side[], y: number) {
  const xs = sides.flatMap((s) =>
    roots([s.a.y - y, s.b.y, s.c.y]).map((t) => at(s, t).x),
  );
  return xs.sort((a, b) => a - b);
}
export function outlinesOverlap(a: Side[], b: Side[]) {
  const levels: number[] = [];
  for (const s of [...a, ...b]) {
    levels.push(s.a.y);
    const t = -s.b.y / (2 * s.c.y);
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
