import { insertLayer } from "./mesh-order";
import {
  CIRCLE_RADIUS_MAX,
  CIRCLE_RADIUS_MIN,
  CIRCLE_RADIUS_STEP,
  type CircleAppearance,
  type CircleAxis,
  circleAppearanceSchema,
  type Model,
  newCircleName,
} from "./model-schema";
import { setPlacedAxis, snap } from "./placed-layer";

export function addCircle(
  model: Model,
  selected: readonly string[],
  id: string,
): Model {
  return insertLayer(model, selected, {
    kind: "circle",
    id,
    name: newCircleName(
      model.parts.flatMap((part) => (part.kind === "circle" ? part.name : [])),
    ),
    x: 0,
    y: 0,
    radius: 4,
    appearance: "raised",
    colormap: "weapon",
  });
}

function updateCircles(
  model: Model,
  ids: readonly string[],
  patch: { radius: number } | { appearance: CircleAppearance },
): Model {
  const chosen = new Set(ids);
  let changed = false;
  const parts = model.parts.map((part) => {
    if (part.kind !== "circle" || !chosen.has(part.id)) return part;
    if (
      "radius" in patch
        ? part.radius === patch.radius
        : part.appearance === patch.appearance
    )
      return part;
    changed = true;
    return { ...part, ...patch };
  });
  return changed ? { ...model, parts } : model;
}

export function setCircleAxis(
  model: Model,
  ids: readonly string[],
  axis: CircleAxis,
  value: number,
): Model {
  if (axis !== "radius")
    return setPlacedAxis(model, ids, "circle", axis, value);
  return updateCircles(model, ids, {
    radius: snap(
      value,
      CIRCLE_RADIUS_MIN,
      CIRCLE_RADIUS_MAX,
      CIRCLE_RADIUS_STEP,
    ),
  });
}

export function setCircleAppearance(
  model: Model,
  ids: readonly string[],
  appearance: CircleAppearance,
): Model {
  return updateCircles(model, ids, {
    appearance: circleAppearanceSchema.parse(appearance),
  });
}
