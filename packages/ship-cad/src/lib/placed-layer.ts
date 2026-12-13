import {
  COCKPIT_STEP,
  COCKPIT_X_MAX,
  COCKPIT_X_MIN,
  COCKPIT_Y_MAX,
  COCKPIT_Y_MIN,
  type Model,
} from "./model-schema";

export function snap(
  value: number,
  min: number,
  max: number,
  step: number,
): number {
  if (!Number.isFinite(value))
    throw new RangeError("Layer dimensions must be finite");
  return Math.round(Math.max(min, Math.min(max, value)) / step) * step + 0;
}

function position(axis: "x" | "y", value: number) {
  return axis === "x"
    ? snap(value, COCKPIT_X_MIN, COCKPIT_X_MAX, COCKPIT_STEP)
    : snap(value, COCKPIT_Y_MIN, COCKPIT_Y_MAX, COCKPIT_STEP);
}

export function setPlacedAxis(
  model: Model,
  ids: readonly string[],
  kind: "cockpit" | "circle",
  axis: "x" | "y",
  value: number,
): Model {
  const next = position(axis, value);
  const chosen = new Set(ids);
  let changed = false;
  const parts = model.parts.map((part) => {
    if (part.kind !== kind || !chosen.has(part.id) || part[axis] === next)
      return part;
    changed = true;
    return { ...part, [axis]: next };
  });
  return changed ? { ...model, parts } : model;
}

export function movePlacedLayer(
  model: Model,
  id: string,
  x: number,
  y: number,
): Model {
  const layer = model.parts.find((part) => part.id === id);
  if (!layer || layer.kind === "mesh") return model;
  const nextX = position("x", x);
  const nextY = position("y", y);
  if (layer.x === nextX && layer.y === nextY) return model;
  return {
    ...model,
    parts: model.parts.map((part) =>
      part === layer ? { ...layer, x: nextX, y: nextY } : part,
    ),
  };
}
