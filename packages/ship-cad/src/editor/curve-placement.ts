import { curveTarget } from "../lib/curve-geometry";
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
