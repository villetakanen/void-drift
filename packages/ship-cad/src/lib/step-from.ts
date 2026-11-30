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

// What Z height-style digits to show: two for an off-step value, else the
// option's usual count.
export function digitsFor(value: number, step: number, usual: number): number {
  return isOffStep(value, step) ? 2 : usual;
}
