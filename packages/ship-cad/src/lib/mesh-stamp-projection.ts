import type { ResolvedFace } from "./model";
import { containsPoint, distanceSquared, type OutlinePoint } from "./outline";

type Point = { x: number; y: number };
type Triangle = [Point, Point, Point];
export type MeshStampPiece = {
  faceId: string;
  clip: OutlinePoint[];
  /** Canvas transform arguments and SVG matrix coefficients: [a, b, c, d, e, f]. */
  transform: [number, number, number, number, number, number];
};

export type MeshStampClipGroup = {
  clips: OutlinePoint[][];
  transform: MeshStampPiece["transform"];
};

/** Combine adjacent equivalent mappings without changing paint order. */
export function groupMeshStampPieces(
  pieces: readonly MeshStampPiece[],
): MeshStampClipGroup[] {
  const groups: MeshStampClipGroup[] = [];
  for (const piece of pieces) {
    const previous = groups.at(-1);
    const equal =
      previous &&
      piece.transform.every(
        (v, i) =>
          Math.abs(v - previous.transform[i]) <=
          1e-9 * Math.max(1, Math.abs(v), Math.abs(previous.transform[i])),
      );
    // Consistent winding makes the nonzero rule union the subpaths, even for
    // meshes whose adjacent triangles have opposite vertex ordering.
    const winding = piece.clip.reduce(
      (sum, p, i) => sum + cross(p, piece.clip[(i + 1) % piece.clip.length]),
      0,
    );
    const clip =
      winding < 0
        ? piece.clip
            .map(({ x, y }, i) => {
              const { control, control2 } =
                piece.clip[(i + piece.clip.length - 1) % piece.clip.length];
              return control2
                ? { x, y, control: control2, control2: control }
                : { x, y, control };
            })
            .reverse()
        : piece.clip;
    if (equal && previous) previous.clips.push(clip);
    else groups.push({ clips: [clip], transform: piece.transform });
  }
  return groups;
}

type Stamp = {
  x: number;
  y: number;
  rotation: number;
  width: number;
  height: number;
};
type Point3 = Point & { z: number };
const sub3 = (a: Point3, b: Point3): Point3 => ({
  x: a.x - b.x,
  y: a.y - b.y,
  z: a.z - b.z,
});
const dot3 = (a: Point3, b: Point3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross3 = (a: Point3, b: Point3): Point3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const length3 = (v: Point3) => Math.hypot(v.x, v.y, v.z);

const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;
const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const area = (t: Triangle) => cross(sub(t[1], t[0]), sub(t[2], t[0]));

// Clip a convex polygon in image coordinates to the unit square.
function clipUnit(poly: Point[]): Point[] {
  for (const [axis, bound, sign] of [
    ["x", 0, 1],
    ["x", 1, -1],
    ["y", 0, 1],
    ["y", 1, -1],
  ] as const) {
    const input = poly;
    poly = [];
    for (let i = 0; i < input.length; i++) {
      const a = input[i];
      const b = input[(i + 1) % input.length];
      const da = sign * (a[axis] - bound);
      const db = sign * (b[axis] - bound);
      if (da >= 0) poly.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        const t = da / (da - db);
        poly.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
      }
    }
  }
  return poly;
}

/** Project an image onto the anchor-connected host faces. Rotation is clockwise in bow-up CAD. */
export function projectMeshStamp(
  faces: readonly ResolvedFace[],
  stamp: Stamp,
): MeshStampPiece[] {
  if (
    ![stamp.x, stamp.y, stamp.rotation, stamp.width, stamp.height].every(
      Number.isFinite,
    ) ||
    stamp.width <= 0 ||
    stamp.height <= 0
  )
    return [];
  const valid = faces.filter(
    (f) =>
      f.vertices.every((v) => [v.x, v.y, v.z].every(Number.isFinite)) &&
      area(f.vertices) !== 0,
  );
  if (!valid.length) return [];
  const center = { x: stamp.x, y: stamp.y };
  let anchor = 0;
  let nearest = Infinity;
  valid.forEach((f, i) => {
    const d = containsPoint(f.vertices, center)
      ? 0
      : Math.min(
          ...f.vertices.map((a, i) =>
            distanceSquared(center, a, f.vertices[(i + 1) % 3]),
          ),
        );
    if (d < nearest) {
      nearest = d;
      anchor = i;
    }
  });
  const v = valid[anchor].vertices;
  const det = area(v);
  const dz1 = v[1].z - v[0].z;
  const dz2 = v[2].z - v[0].z;
  const gx = (dz1 * (v[2].y - v[0].y) - dz2 * (v[1].y - v[0].y)) / det;
  const gy = ((v[1].x - v[0].x) * dz2 - (v[2].x - v[0].x) * dz1) / det;
  // Positive symmetric square root of the surface metric: no arbitrary shear or rotation.
  const factor = 1 / (1 + Math.hypot(1, gx, gy));
  const chartPoint = (p: Point): Point => {
    const d = sub(p, center);
    const k = factor * (gx * d.x + gy * d.y);
    return { x: d.x + gx * k, y: d.y + gy * k };
  };
  const charts = new Map<number, Triangle>([
    [anchor, v.map(chartPoint) as Triangle],
  ]);
  const queue = [anchor];
  // First path wins, making cuts in non-developable loops deterministic in face order.
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    const face = valid[i];
    const chart = charts.get(i);
    if (!chart) continue;
    for (let j = 0; j < valid.length; j++) {
      if (charts.has(j)) continue;
      const other = valid[j];
      // Match collinear 3D edge segments, including split edges with distinct nodes.
      let joined = false;
      for (let s = 0; s < 3 && !joined; s++) {
        const t = (s + 1) % 3;
        const origin = face.vertices[s];
        const direction = sub3(face.vertices[t], origin);
        const length = length3(direction);
        if (!length) continue;
        const unit = {
          x: direction.x / length,
          y: direction.y / length,
          z: direction.z / length,
        };
        for (let u = 0; u < 3 && !joined; u++) {
          const w = (u + 1) % 3;
          const from = sub3(other.vertices[u], origin);
          const to = sub3(other.vertices[w], origin);
          const start = dot3(from, unit);
          const end = dot3(to, unit);
          const tolerance =
            32 * Number.EPSILON * Math.max(length, length3(from), length3(to));
          if (
            length3(cross3(from, unit)) > tolerance ||
            length3(cross3(to, unit)) > tolerance ||
            Math.min(length, Math.max(start, end)) -
              Math.max(0, Math.min(start, end)) <=
              tolerance
          )
            continue;
          const edge = sub(chart[t], chart[s]);
          const chartLength = Math.hypot(edge.x, edge.y);
          if (!chartLength) continue;
          const pointOnLine = (distance: number): Point => ({
            x: chart[s].x + (distance / length) * edge.x,
            y: chart[s].y + (distance / length) * edge.y,
          });
          const a = pointOnLine(start);
          const b = pointOnLine(end);
          const otherEdge = sub3(other.vertices[w], other.vertices[u]);
          const otherLength = length3(otherEdge);
          const third = (u + 2) % 3;
          const offset = sub3(other.vertices[third], other.vertices[u]);
          const along = dot3(offset, otherEdge) / otherLength;
          // Cross product avoids cancellation in distance² - along² for thin faces.
          const height = length3(cross3(offset, otherEdge)) / otherLength;
          if (!height) continue;
          const e = sub(b, a);
          const len = Math.hypot(e.x, e.y);
          if (!len) continue;
          const side = cross(e, sub(chart[(s + 2) % 3], a)) > 0 ? -1 : 1;
          const next = [] as unknown as Triangle;
          next[u] = a;
          next[w] = b;
          next[third] = {
            x: a.x + (along * e.x - height * side * e.y) / len,
            y: a.y + (along * e.y + height * side * e.x) / len,
          };
          charts.set(j, next);
          queue.push(j);
          joined = true;
        }
      }
    }
  }
  const angle =
    ((Math.abs(stamp.rotation) > 1e15 ? stamp.rotation % 360 : stamp.rotation) *
      Math.PI) /
    180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const toImage = (p: Point): Point => ({
    x: (cos * p.x + sin * p.y) / stamp.width + 0.5,
    y: (-sin * p.x + cos * p.y) / stamp.height + 0.5,
  });
  const pieces: MeshStampPiece[] = [];
  for (const [i, chart] of charts) {
    const image = chart.map(toImage) as Triangle;
    const d = area(image);
    if (!Number.isFinite(d) || d === 0) continue;
    const xy = valid[i].vertices;
    const e1 = sub(image[1], image[0]);
    const e2 = sub(image[2], image[0]);
    const x1 = sub(xy[1], xy[0]);
    const x2 = sub(xy[2], xy[0]);
    const a = (x1.x * e2.y - x2.x * e1.y) / d;
    const c = (x2.x * e1.x - x1.x * e2.x) / d;
    const b = (x1.y * e2.y - x2.y * e1.y) / d;
    const dd = (x2.y * e1.x - x1.y * e2.x) / d;
    const transform: MeshStampPiece["transform"] = [
      a,
      b,
      c,
      dd,
      xy[0].x - a * image[0].x - c * image[0].y,
      xy[0].y - b * image[0].x - dd * image[0].y,
    ];
    // The image already limits paint to its unit square. Keep the whole
    // curved clip so an image entirely outside the chord can still appear.
    if (xy.some((v) => v.control) && transform.every(Number.isFinite)) {
      pieces.push({ faceId: valid[i].id, clip: xy, transform });
      continue;
    }
    const clipped = clipUnit(image);
    if (clipped.length < 3 || !transform.every(Number.isFinite)) continue;
    const clip = clipped.map((p) => ({
      x: a * p.x + c * p.y + transform[4],
      y: b * p.x + dd * p.y + transform[5],
    }));
    const polygonArea = clip.reduce(
      (sum, p, k) => sum + cross(p, clip[(k + 1) % clip.length]),
      0,
    );
    if (
      polygonArea !== 0 &&
      clip.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
    )
      pieces.push({ faceId: valid[i].id, clip, transform });
  }
  return pieces;
}
