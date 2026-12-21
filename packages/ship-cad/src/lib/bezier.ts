export function evaluate(coefficients: readonly number[], t: number) {
  return coefficients.reduceRight((sum, c) => sum * t + c, 0);
}

export function derivative(coefficients: readonly number[]) {
  return coefficients.slice(1).map((v, i) => (i + 1) * v);
}

// Ascending powers. Derivative roots split the unit interval into monotone
// pieces, so each sign change isolates a single crossing.
export function rootsInUnit(
  coefficients: readonly number[],
  inclusive = false,
): number[] {
  const c = [...coefficients];
  while (c.at(-1) === 0) c.pop();
  if (c.length < 2) return [];
  if (c.length === 2) {
    const t = -c[0] / c[1];
    return (inclusive ? t >= 0 && t <= 1 : t > 0 && t < 1) ? [t] : [];
  }
  const cuts = [0, ...rootsInUnit(derivative(c)), 1];
  const eps = inclusive
    ? Number.EPSILON * 16 * Math.max(...c.map(Math.abs))
    : 0;
  const roots: number[] = [];
  for (let i = 1; i < cuts.length; i++) {
    let lo = cuts[i - 1],
      hi = cuts[i];
    const start = evaluate(c, lo),
      end = evaluate(c, hi);
    if ((lo || inclusive) && Math.abs(start) <= eps) roots.push(lo);
    if (!start || !end || start > 0 === end > 0) continue;
    for (let n = 0; n < 54; n++) {
      const mid = (lo + hi) / 2;
      if (evaluate(c, mid) > 0 === start > 0) lo = mid;
      else hi = mid;
    }
    roots.push((lo + hi) / 2);
  }
  if (inclusive && Math.abs(evaluate(c, 1)) <= eps) roots.push(1);
  return roots;
}

export function cubic(a: number, c: number, d: number, b: number) {
  return [a, 3 * (c - a), 3 * (a - 2 * c + d), b - a + 3 * (c - d)];
}
