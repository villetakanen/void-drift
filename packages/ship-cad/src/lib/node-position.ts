import {
  HEIGHT_MAX,
  HEIGHT_MIN,
  HEIGHT_STEP,
  MIRROR_X_MIN,
  type Model,
  type ModelNode,
  type NodeAxis,
  SLIDE_STEP,
  X_MAX,
  X_MIN,
  X_STEP,
  Y_MAX,
  Y_MIN,
  Y_STEP,
} from "./model-schema";
import { modelProblem } from "./model-validity";
import {
  adjustHeights,
  chooseAdjustment,
  type FlatnessChoice,
  type FlatnessEdit,
  followEdgeLocks,
  planeHeightAt,
} from "./panel-flatness";

// Node position edits and the Node options readouts, kept free of UI state.

function keepsMirrorSides(previous: Model, next: Model): boolean {
  return previous.nodes.every(
    (node, i) =>
      !node.mirror ||
      node.x === 0 ||
      Math.sign(next.nodes[i].x) === Math.sign(node.x),
  );
}

// Each axis's slider range and step. X is the distance from the centreline.
export const AXIS_LIMITS: Record<
  NodeAxis,
  { min: number; max: number; step: number }
> = {
  x: { min: X_MIN, max: X_MAX, step: X_STEP },
  y: { min: Y_MIN, max: Y_MAX, step: Y_STEP },
  z: { min: HEIGHT_MIN, max: HEIGHT_MAX, step: HEIGHT_STEP },
};

// Snap to a step, halves rounding up, never returning -0.
export function snapToStep(value: number, step: number): number {
  const snapped = Math.round(value / step) * step;
  return snapped === 0 ? 0 : snapped;
}

// The value an axis shows for a node: x as its distance from the centreline.
export function axisValue(
  position: Pick<ModelNode, NodeAxis>,
  axis: NodeAxis,
): number {
  return axis === "x" ? Math.abs(position.x) : position[axis];
}

// What an option shows for the selected nodes' values. None: no value. One
// shared value: that value. Differing values: Mixed, with the knob at their
// mean snapped to the step (halves round up).
export type Readout =
  | { kind: "none" }
  | { kind: "value"; value: number }
  | { kind: "mixed"; value: number };

export function readout(values: readonly number[], step: number): Readout {
  if (!values.length) return { kind: "none" };
  const [first] = values;
  if (values.every((value) => value === first))
    return { kind: "value", value: first };
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return { kind: "mixed", value: snapToStep(mean, step) };
}

// The model with every named node, and its mirror twin, at one shared value
// on an axis, and every panel kept flat under Panel flatness. A height edit
// pins the nodes at the value; a plan edit puts them on their panel's plane
// at the new position. The nodes Panel flatness moves are chosen once, at the
// on-step value closest to the request, ignoring ranges. The value applied is
// then the on-step value closest to the request at which that choice keeps
// the model valid (ranges, symmetry, no folded face and flat panels); between
// two equally close values, the one closer to the nodes' current value (or
// Mixed knob) wins. The model is unchanged when no value is valid. Every node
// keeps its identity and its place in the model's order. X cannot be set on a
// centreline node; unknown node ids and non-finite requests are rejected.
//
// A drag passes the choice its first step made as `held`, so Panel flatness
// moves the same nodes throughout the drag: no value then falls back to
// another choice. Without it, each edit chooses for itself.
export function setNodeAxis(
  model: Model,
  ids: readonly string[],
  axis: NodeAxis,
  request: number,
  held?: FlatnessChoice,
): Model {
  return editNodeAxis(model, ids, axis, request, held).model;
}

// `setNodeAxis` with the choice of nodes Panel flatness made, for a drag to
// hold: `held` when given, else the one made at the closest on-step value.
// Null when no choice keeps the panels flat there, or when that value is the
// nodes' shared current one: an edit that asks for no change has no choice to
// hold.
export function editNodeAxis(
  model: Model,
  ids: readonly string[],
  axis: NodeAxis,
  request: number,
  held?: FlatnessChoice,
): { model: Model; choice: FlatnessChoice | null } {
  if (!Number.isFinite(request))
    throw new RangeError("Requested value must be finite");
  const byId = new Map(model.nodes.map((node) => [node.id, node]));
  const targets = ids.map((id) => {
    const node = byId.get(id);
    if (!node) throw new RangeError(`Unknown node: ${id}`);
    if (node.edgeLock) throw new RangeError(`Node is edge-locked: ${id}`);
    if (axis === "x" && !node.mirror)
      throw new RangeError(`X is locked for a centreline node: ${id}`);
    return node;
  });
  if (!targets.length) return { model, choice: held ?? null };
  const { min, max, step } = AXIS_LIMITS[axis];
  const current = readout(
    targets.map((node) => axisValue(node, axis)),
    step,
  );
  const reference = current.kind === "none" ? request : current.value;
  const low = Math.ceil((axis === "x" ? MIRROR_X_MIN : min) / step);
  const high = Math.floor(max / step);
  const candidates: number[] = [];
  for (let k = low; k <= high; k++) candidates.push(k * step || 0);
  candidates.sort(
    (a, b) =>
      Math.abs(a - request) - Math.abs(b - request) ||
      Math.abs(a - reference) - Math.abs(b - reference),
  );
  // The edit at one value: the model with the plan positions applied and
  // what it asks of the heights.
  const editAt = (value: number): { model: Model; edit: FlatnessEdit } => {
    if (axis === "z") {
      const pinned = new Map<string, number>();
      for (const node of targets) pinned.set(node.id, value);
      return { model, edit: { pinned } };
    }
    const moved = new Map<string, Partial<ModelNode>>();
    for (const node of targets) {
      if (axis === "x") {
        const side = Math.sign(node.x);
        moved.set(node.id, { x: side * value });
        if (node.mirror) moved.set(node.mirror, { x: -side * value });
      } else {
        moved.set(node.id, { y: value });
        if (node.mirror) moved.set(node.mirror, { y: value });
      }
    }
    const free = new Map<string, number>();
    const next = {
      ...model,
      nodes: model.nodes.map((node) => {
        const change = moved.get(node.id);
        if (!change) return node;
        const at = { ...node, ...change };
        free.set(node.id, planeHeightAt(model, node.id, at));
        return at;
      }),
    };
    return { model: followEdgeLocks(next), edit: { free } };
  };
  let choice: FlatnessChoice | null = held ?? null;
  if (!held) {
    const target = editAt(candidates[0]);
    choice = chooseAdjustment(target.model, target.edit);
  }
  const unchanged = current.kind === "value" && candidates[0] === current.value;
  const made = held ?? (unchanged ? null : choice);
  for (const value of candidates) {
    const { model: planned, edit } = editAt(value);
    const next = held
      ? adjustHeights(planned, edit, held)
      : ((choice && adjustHeights(planned, edit, choice)) ??
        adjustHeights(planned, edit));
    if (next && keepsMirrorSides(model, next) && modelProblem(next) === null)
      return { model: next, choice: made };
  }
  return { model, choice: made };
}

// Set a shared ratio on locked nodes and their mirror twins.
export function setNodeSlide(
  model: Model,
  ids: readonly string[],
  request: number,
): Model {
  if (!Number.isFinite(request))
    throw new RangeError("Requested value must be finite");
  const byId = new Map(model.nodes.map((node) => [node.id, node]));
  const targets = ids.map((id) => {
    const node = byId.get(id);
    if (!node?.edgeLock) throw new RangeError(`Not an edge-locked node: ${id}`);
    return node;
  });
  if (!targets.length) return model;
  const selected = new Set(
    targets.flatMap((node) =>
      node.mirror ? [node.id, node.mirror] : [node.id],
    ),
  );
  const current = readout(
    targets.map((node) => node.edgeLock?.t ?? 0),
    SLIDE_STEP,
  );
  const reference = current.kind === "none" ? request : current.value;
  const candidates = Array.from({ length: 19 }, (_, i) => (i + 1) / 20);
  const pinned = new Map<string, number>();
  for (const node of model.nodes) {
    if (!selected.has(node.id) || !node.edgeLock) continue;
    for (const id of [node.edgeLock.start, node.edgeLock.end]) {
      const anchor = byId.get(id);
      if (!anchor) continue;
      pinned.set(anchor.id, anchor.z);
      if (anchor.mirror) pinned.set(anchor.mirror, anchor.z);
    }
  }
  candidates.sort(
    (a, b) =>
      Math.abs(a - request) - Math.abs(b - request) ||
      Math.abs(a - reference) - Math.abs(b - reference),
  );
  for (const t of candidates) {
    const planned = followEdgeLocks({
      ...model,
      nodes: model.nodes.map((node) =>
        selected.has(node.id) && node.edgeLock
          ? { ...node, edgeLock: { ...node.edgeLock, t } }
          : node,
      ),
    });
    const free = new Map(
      planned.nodes
        .filter((node) => selected.has(node.id))
        .map((node) => [node.id, node.z]),
    );
    const next = adjustHeights(planned, { free, pinned });
    if (next && keepsMirrorSides(model, next) && modelProblem(next) === null)
      return next;
  }
  return model;
}

// Remove locks without changing positions.
export function unlockNodes(model: Model, ids: readonly string[]): Model {
  const byId = new Map(model.nodes.map((node) => [node.id, node]));
  const selected = new Set<string>();
  for (const id of ids) {
    const node = byId.get(id);
    if (!node) throw new RangeError(`Unknown node: ${id}`);
    selected.add(id);
    if (node.mirror) selected.add(node.mirror);
  }
  return {
    ...model,
    nodes: model.nodes.map((node) => {
      if (!selected.has(node.id) || !node.edgeLock) return node;
      const { edgeLock: _lock, ...free } = node;
      return free;
    }),
  };
}
