// Stepping a slider from a value that sits between its steps, such as a node
// height a panel set. Free of UI state.

const EPSILON = 1e-9;

// Whether a value lies off the step grid anchored at zero.
export function isOffStep(value: number, step: number): boolean {
  const steps = value / step;
  return Math.abs(steps - Math.round(steps)) > EPSILON;
}

// The first step in a direction from a value: the next grid step beyond an
// off-step value, or one step from an on-step value. Never -0.
export function stepFrom(
  value: number,
  step: number,
  direction: 1 | -1,
): number {
  const steps = value / step;
  const target = isOffStep(value, step)
    ? direction > 0
      ? Math.ceil(steps)
      : Math.floor(steps)
    : Math.round(steps) + direction;
  const next = target * step;
  return next === 0 ? 0 : next;
}

// A directional step within limits, or no edit when no step exists outward.
export function boundedStepFrom(
  value: number,
  step: number,
  direction: 1 | -1,
  min: number,
  max: number,
): number | null {
  const next = stepFrom(value, step, direction);
  if ((direction > 0 && next > max) || (direction < 0 && next < min))
    return null;
  return Math.max(min, Math.min(max, next));
}

// What Z height-style digits to show: two for an off-step value, else the
// option's usual count.
export function digitsFor(value: number, step: number, usual: number): number {
  return isOffStep(value, step) ? 2 : usual;
}

// The value a pointer drag on a slider applies when it started at an off-step
// value. The native input offers the step nearest the pointer, so a press on
// the knob would round the start away. The first step instead goes to the next
// step in the pointer's direction, and no further than the value offered.
// `moved` is the pointer's travel along the track since the press: zero with
// the offer at the start's nearest step is the press itself, which changes
// nothing (null); zero elsewhere is a click on the track, taken as offered.
export function dragFrom(
  start: number,
  step: number,
  offered: number,
  moved: number,
): number | null {
  if (!isOffStep(start, step)) return offered;
  const direction: 1 | -1 | 0 = moved > 0 ? 1 : moved < 0 ? -1 : 0;
  if (direction === 0) {
    const nearest = Math.round(start / step) * step;
    return Math.abs(offered - nearest) <= EPSILON ? null : offered;
  }
  const first = stepFrom(start, step, direction);
  return direction > 0 ? Math.max(offered, first) : Math.min(offered, first);
}
