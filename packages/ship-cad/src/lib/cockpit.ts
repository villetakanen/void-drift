import type { CockpitId } from "@void-drift/design-system/cockpits";
import { getCockpit } from "./cockpit-catalog";
import type { CadPoint2D } from "./model";
import {
  COCKPIT_NAMES,
  COCKPIT_STEP,
  COCKPIT_X_MAX,
  COCKPIT_X_MIN,
  COCKPIT_Y_MAX,
  COCKPIT_Y_MIN,
  cockpitIdSchema,
  cockpitPartSchema,
  type Model,
  modelElements,
  type PlacedCockpit,
} from "./model-schema";

export function cockpitShapes(cockpit: PlacedCockpit): CadPoint2D[][] {
  const footprint = getCockpit(cockpit.cockpit).footprint;
  if (footprint.kind === "circle")
    return [
      Array.from({ length: 64 }, (_, i) => {
        const angle = (i * Math.PI * 2) / 64;
        return {
          x: cockpit.x + footprint.radius * Math.cos(angle),
          y: cockpit.y + footprint.radius * Math.sin(angle),
        };
      }),
    ];
  return [
    footprint.points.map(([x, y]) => ({ x: cockpit.x + x, y: cockpit.y + y })),
  ];
}

export function containsPolygon(
  points: readonly CadPoint2D[],
  point: CadPoint2D,
): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[j];
    const b = points[i];
    const cross = (point.x - a.x) * (b.y - a.y) - (point.y - a.y) * (b.x - a.x);
    if (
      Math.abs(cross) < 1e-9 &&
      point.x >= Math.min(a.x, b.x) &&
      point.x <= Math.max(a.x, b.x) &&
      point.y >= Math.min(a.y, b.y) &&
      point.y <= Math.max(a.y, b.y)
    )
      return true;
    if (
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    )
      inside = !inside;
  }
  return inside;
}

export function hitCockpit(cockpit: PlacedCockpit, point: CadPoint2D): boolean {
  const footprint = getCockpit(cockpit.cockpit).footprint;
  if (footprint.kind === "circle")
    return (
      Math.hypot(point.x - cockpit.x, point.y - cockpit.y) <= footprint.radius
    );
  return containsPolygon(cockpitShapes(cockpit)[0], point);
}

export function addCockpit(
  model: Model,
  selected: readonly string[],
  id: string,
  cockpit: CockpitId = "aegis",
): Model {
  if (!id) throw new RangeError("An identity is required");
  if (modelElements(model).some((item) => item.id === id))
    throw new RangeError(`Identity already in use: ${id}`);
  cockpitIdSchema.parse(cockpit);
  const part = cockpitPartSchema.parse({
    kind: "cockpit",
    id,
    cockpit,
    name: COCKPIT_NAMES[cockpit],
    x: 0,
    y: 0,
  });
  const chosen = new Set(selected);
  const last = model.parts.findLastIndex((item) => chosen.has(item.id));
  const at = last < 0 ? model.parts.length : last + 1;
  return {
    ...model,
    parts: [...model.parts.slice(0, at), part, ...model.parts.slice(at)],
  };
}

export function setCockpitType(
  model: Model,
  ids: readonly string[],
  cockpit: CockpitId,
): Model {
  cockpitIdSchema.parse(cockpit);
  const chosen = new Set(ids);
  let changed = false;
  const parts = model.parts.map((part) => {
    if (
      part.kind !== "cockpit" ||
      !chosen.has(part.id) ||
      part.cockpit === cockpit
    )
      return part;
    changed = true;
    return cockpitPartSchema.parse({
      ...part,
      cockpit,
      name:
        part.name === COCKPIT_NAMES[part.cockpit]
          ? COCKPIT_NAMES[cockpit]
          : part.name,
    });
  });
  return changed ? { ...model, parts } : model;
}

function snap(value: number, min: number, max: number): number {
  if (!Number.isFinite(value))
    throw new RangeError("Cockpit position must be finite");
  return (
    Math.round(Math.max(min, Math.min(max, value)) / COCKPIT_STEP) *
      COCKPIT_STEP +
    0
  );
}

export function setCockpitAxis(
  model: Model,
  ids: readonly string[],
  axis: "x" | "y",
  value: number,
): Model {
  const position =
    axis === "x"
      ? snap(value, COCKPIT_X_MIN, COCKPIT_X_MAX)
      : snap(value, COCKPIT_Y_MIN, COCKPIT_Y_MAX);
  const chosen = new Set(ids);
  let changed = false;
  const parts = model.parts.map((part) => {
    if (
      part.kind !== "cockpit" ||
      !chosen.has(part.id) ||
      part[axis] === position
    )
      return part;
    changed = true;
    return cockpitPartSchema.parse({ ...part, [axis]: position });
  });
  return changed ? { ...model, parts } : model;
}

export function moveCockpit(
  model: Model,
  id: string,
  x: number,
  y: number,
): Model {
  return setCockpitAxis(setCockpitAxis(model, [id], "x", x), [id], "y", y);
}

export function removeCockpits(model: Model, ids: readonly string[]): Model {
  const chosen = new Set(ids);
  const parts = model.parts.filter(
    (part) => part.kind !== "cockpit" || !chosen.has(part.id),
  );
  return parts.length === model.parts.length ? model : { ...model, parts };
}
