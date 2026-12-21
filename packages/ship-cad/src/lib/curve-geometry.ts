import {
  boundaryGuides,
  cubicReachLimits,
  curveTarget,
  mirror,
  sameEdge,
} from "./curve-outline";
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

export function refinementTargets(
  model: Model,
  existing: FaceCurve,
): FaceCurve[] {
  const base = edit(model, existing, true);
  return [
    [existing.smooth, existing.corner],
    [existing.corner, existing.smooth],
  ].flatMap(([smooth, corner]) =>
    boundaryGuides(base, smooth, corner).flatMap((guide) => {
      const target = {
        smooth,
        corner,
        guide,
        reach:
          smooth === existing.corner && existing.second
            ? existing.second.reach
            : existing.reach,
      };
      const twin = mirror(base, target);
      if (
        sameEdge(twin, smooth, corner) ||
        sameEdge(twin, smooth, guide) ||
        !boundaryGuides(base, twin.smooth, twin.corner).includes(twin.guide) ||
        base.faces.some((face) =>
          face.curves?.some((curve) =>
            [target, twin].some(
              (candidate) =>
                sameEdge(candidate, curve.smooth, curve.guide) ||
                (curve.second &&
                  sameEdge(candidate, curve.corner, curve.second.guide)),
            ),
          ),
        )
      )
        return [];
      return [target];
    }),
  );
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
  const existing = model.faces
    .flatMap((f) => f.curves ?? [])
    .find((c) => sameEdge(c, target.smooth, target.corner));
  const choices = existing
    ? refinementTargets(model, existing)
    : [curveTarget(model, target.smooth, target.corner)];
  const eligible = (end: string, guide: string) =>
    choices.some((c) => c?.smooth === end && c.guide === guide);
  if (
    !eligible(target.smooth, target.guide) ||
    (target.second && !eligible(target.corner, target.second.guide))
  )
    return {
      model,
      reason: "Curve needs a straight boundary guide at each smooth end",
    };
  const base = existing ? edit(model, existing, true) : model;
  if (target.second) {
    const second = target.second;
    if (!(second.reach > 0 && Number.isFinite(second.reach)))
      return { model, reason: "Pull toward positive reach" };
    const [firstLimit, secondLimit] = cubicReachLimits(target, model.nodes);
    const first = Math.min(reach, firstLimit);
    const last = Math.min(second.reach, secondLimit);
    const limited = first !== reach || last !== second.reach;
    const origin =
      existing?.second &&
      existing.smooth === target.smooth &&
      existing.guide === target.guide &&
      existing.second.guide === second.guide
        ? existing
        : undefined;
    const blend = (start: number, end: number, t: number) =>
      t === 1 ? end : start + (end - start) * t;
    const at = (t: number) =>
      edit(
        base,
        {
          ...target,
          reach: blend(origin?.reach ?? 0, first, t),
          second: {
            ...second,
            reach: blend(origin?.second?.reach ?? 0, last, t),
          },
        },
        false,
      );
    return constrainedEdit(
      model,
      at,
      1,
      limited ? "Cubic handle limit reached." : null,
    );
  }
  const at = (r: number) => edit(base, { ...target, reach: r }, false);
  if (existing?.second) {
    const next = at(reach);
    const reason = modelProblem(next);
    return { model: reason ? model : next, reason };
  }
  return constrainedEdit(model, at, reach, null);
}

function constrainedEdit(
  model: Model,
  at: (r: number) => Model,
  reach: number,
  limit: string | null,
): Result {
  const next = at(reach);
  let reason = modelProblem(next);
  if (!reason) return { model: next, reason: limit };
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
