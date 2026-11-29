export interface NumberFieldOptions {
  min: number;
  max: number;
  step: number;
  snapToStep?: boolean;
}

export function formatNumberValue(
  value: number,
  minDigits = 1,
  maxDigits = Math.max(minDigits, 2),
): string {
  const fixed = value.toFixed(maxDigits);
  const normalized = Number(fixed) === 0 ? (0).toFixed(maxDigits) : fixed;
  const [whole, fraction = ""] = normalized.split(".");
  let trimmed = fraction;
  while (trimmed.length > minDigits && trimmed.endsWith("0"))
    trimmed = trimmed.slice(0, -1);
  return trimmed ? `${whole}.${trimmed}` : whole;
}

function bounded(
  value: number,
  { min, max, step, snapToStep = false }: NumberFieldOptions,
): number {
  let result = Math.min(max, Math.max(min, value));
  if (snapToStep)
    result = Math.min(
      max,
      Math.max(min, min + Math.round((result - min) / step) * step),
    );
  return result === 0 ? 0 : result;
}

export function commitNumberDraft(
  draft: string | number,
  fallback: number,
  options: NumberFieldOptions,
): number {
  if (typeof draft === "string" && draft.trim() === "") return fallback;
  const value = Number(draft);
  return Number.isFinite(value) ? bounded(value, options) : fallback;
}

export function stepNumberDraft(
  draft: string,
  dirty: boolean,
  current: number,
  direction: 1 | -1,
  options: NumberFieldOptions,
): number {
  const base = dirty ? commitNumberDraft(draft, current, options) : current;
  return stepNumberValue(base, direction, options);
}

export function stepNumberValue(
  value: number,
  direction: 1 | -1,
  options: NumberFieldOptions,
): number {
  return bounded(
    Number((value + direction * options.step).toPrecision(15)),
    options,
  );
}
