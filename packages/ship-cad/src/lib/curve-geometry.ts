import { curveTarget, mirror, sameEdge } from "./curve-outline";
import type { FaceCurve, Model } from "./model-schema";
import { modelProblem } from "./model-validity";

export { curveControl, curveTarget } from "./curve-outline";

function edit(model: Model, target: FaceCurve, remove: boolean): Model {
  const pair = [target, mirror(model, target)];
  return {
    ...model,
    faces: model.faces.map((face) => {
      const changes = pair.filter(
        (c) => face.nodes.includes(c.smooth) && face.nodes.includes(c.corner),
      );
      if (!changes.length) return face;
      const { curves = [], ...rest } = face;
      const next = remove
        ? curves.filter(
            (c) => !changes.some((t) => sameEdge(t, c.smooth, c.corner)),
          )
        : [...curves, ...changes];
      return next.length ? { ...rest, curves: next } : rest;
    }),
  };
}

type Result = { model: Model; reason: string | null };
export function straightenCurve(model: Model, target: FaceCurve): Result {
  const next = edit(model, target, true);
  const reason = modelProblem(next);
  return { model: reason ? model : next, reason };
}

export function pullCurve(
  model: Model,
  target: FaceCurve,
  reach: number,
): Result {
  if (!(reach > 0 && Number.isFinite(reach)))
    return { model, reason: "Pull toward positive reach" };
  if (curveTarget(model, target.smooth, target.corner)?.guide !== target.guide)
    return { model, reason: "Curve needs a unique straight boundary guide" };
  const at = (r: number) => edit(model, { ...target, reach: r }, false);
  const next = at(reach);
  let reason = modelProblem(next);
  if (!reason) return { model: next, reason: null };
  // Growing the quadratic sweeps nested regions between it and its chord.
  // Stop when no floating-point value remains between the two bounds.
  let low = 0,
    high = reach,
    best = model;
  while (true) {
    const mid = low + (high - low) / 2;
    if (mid === low || mid === high) break;
    const candidate = at(mid);
    const issue = modelProblem(candidate);
    if (issue) {
      high = mid;
      reason = issue;
    } else {
      low = mid;
      best = candidate;
    }
  }
  return { model: best, reason };
}
