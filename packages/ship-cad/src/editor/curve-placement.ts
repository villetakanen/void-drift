import {
  curveControl,
  curveTarget,
  refinementTargets,
} from "../lib/curve-geometry";
import type { CadPoint2D } from "../lib/model";
import type { FaceCurve, Model } from "../lib/model-schema";
import { listSplitEdges, type SplitEdge } from "../lib/split-edge";

export type CurveAim = { target: FaceCurve; curved: boolean };

export function curveOptions(model: Model): CurveAim[] {
  const edges = listSplitEdges(model);
  const mirrors = new Map(
    model.nodes.map((node) => [node.id, node.mirror ?? node.id]),
  );
  return edges.flatMap(([a, b], index): CurveAim[] => {
    const owners = model.faces.filter(
      (face) => face.nodes.includes(a) && face.nodes.includes(b),
    );
    if (owners.length !== 1) return [];
    const existing = owners[0].curves?.find(
      (c) => [a, b].includes(c.smooth) && [a, b].includes(c.corner),
    );
    if (existing) return [{ target: existing, curved: true }];
    const twin = edges
      .slice(0, index)
      .find(
        ([u, v]) =>
          [a, b].includes(mirrors.get(u) ?? u) &&
          [a, b].includes(mirrors.get(v) ?? v),
      );
    const order = twin && mirrors.get(twin[0]) === b ? [b, a] : [a, b];
    return order.flatMap((smooth) => {
      const target = curveTarget(model, smooth, smooth === a ? b : a);
      return target ? [{ target, curved: false }] : [];
    });
  });
}

export function aimAt(options: CurveAim[], edge: SplitEdge, ratio: number) {
  return (
    options.find(
      ({ target, curved }) =>
        edge.includes(target.smooth) &&
        edge.includes(target.corner) &&
        (curved ||
          Math.abs(ratio - 0.5) <= Number.EPSILON ||
          target.smooth === edge[ratio < 0.5 ? 0 : 1]),
    ) ?? null
  );
}

export function pullAxis(model: Model, target: FaceCurve) {
  const node = (id: string) => {
    const found = model.nodes.find((n) => n.id === id);
    if (!found) throw new Error("Missing curve node");
    return found;
  };
  const s = node(target.smooth),
    c = node(target.corner),
    g = node(target.guide);
  const x = s.y - c.y,
    y = c.x - s.x;
  const denominator = (s.x - g.x) * x + (s.y - g.y) * y;
  return {
    step: (0.5 * Math.hypot(x, y)) / Math.abs(denominator),
    project(start: CadPoint2D, end: CadPoint2D) {
      const a = (end.x - start.x) * x,
        b = (end.y - start.y) * y;
      return Math.abs(a + b) <= Number.EPSILON * 8 * (Math.abs(a) + Math.abs(b))
        ? 0
        : (2 * (a + b)) / denominator;
    },
  };
}

export function unavailableSweep(
  model: Model,
  target: FaceCurve,
): "inward" | "outward" {
  const face = model.faces.find(
    (f) => f.nodes.includes(target.smooth) && f.nodes.includes(target.corner),
  );
  const point = (id: string) => model.nodes.find((n) => n.id === id);
  const s = point(target.smooth),
    c = point(target.corner),
    g = point(target.guide);
  const third = face?.nodes
    .map(point)
    .find((n) => n && n.id !== target.smooth && n.id !== target.corner);
  if (!s || !c || !g || !third) return "inward";
  const cross = (x: number, y: number) =>
    (c.x - s.x) * (y - s.y) - (c.y - s.y) * (x - s.x);
  // Nonpositive reach places the control on the guide side of the chord.
  return cross(third.x, third.y) * cross(g.x, g.y) > 0 ? "inward" : "outward";
}

export function curveEnds(target: FaceCurve): FaceCurve[] {
  return target.second
    ? [
        target,
        { smooth: target.corner, corner: target.smooth, ...target.second },
      ]
    : [target];
}

export function refinementOptions(model: Model, current: FaceCurve) {
  const singles = refinementTargets(model, current);
  const pairs = singles
    .filter((c) => c.smooth === current.smooth)
    .flatMap((first) =>
      singles
        .filter((c) => c.smooth === current.corner)
        .map(({ guide, reach }) => ({
          ...first,
          second: { guide, reach },
        })),
    );
  return [...singles, ...pairs];
}

export function curvePath(model: Model, { target, curved }: CurveAim) {
  const a = model.nodes.find((n) => n.id === target.smooth);
  const b = model.nodes.find((n) => n.id === target.corner);
  if (!a || !b) return "";
  const controls = curveEnds(target).map((end) => {
    const p = curveControl(end, model.nodes);
    return `${p.x} ${p.y}`;
  });
  const command = curved
    ? (target.second ? "C" : "Q") + controls.join(" ")
    : "L";
  return `M${a.x} ${a.y} ${command} ${b.x} ${b.y}`;
}

// At the cubic midpoint each control contributes 3/8 of its displacement.
// Project onto their combined motion so a drag preserves the reach ratio.
export function segmentScale(
  model: Model,
  target: FaceCurve,
  start: CadPoint2D,
  end: CadPoint2D,
) {
  const offsets = curveEnds(target).map((c) => {
    const p = curveControl(c, model.nodes);
    const s = model.nodes.find((n) => n.id === c.smooth);
    if (!s) throw new Error("Missing curve endpoint");
    return { x: p.x - s.x, y: p.y - s.y };
  });
  const [a, b] = offsets;
  const x = ((a.x + b.x) * 3) / 8,
    y = ((a.y + b.y) * 3) / 8;
  const length = x * x + y * y;
  if (length < 1e-12)
    return (
      1 +
      ((end.x - start.x) * a.x + (end.y - start.y) * a.y) /
        (a.x * a.x + a.y * a.y)
    );
  return 1 + ((end.x - start.x) * x + (end.y - start.y) * y) / length;
}
