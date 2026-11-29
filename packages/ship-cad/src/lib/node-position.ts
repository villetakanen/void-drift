import { PRIMARY_BODY_ID, shapeProblem } from "./body";
import {
  HEIGHT_MAX,
  HEIGHT_MIN,
  HEIGHT_STEP,
  MIRROR_X_MIN,
  type ModelNode,
  type NodeAxis,
  type NodePosition,
  type NodePositions,
  X_MAX,
  X_MIN,
  X_STEP,
  Y_MAX,
  Y_MIN,
  Y_STEP,
} from "./model-schema";

// Node position edits and the Node options readouts, kept free of UI state.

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
export function axisValue(position: NodePosition, axis: NodeAxis): number {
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

// Positions with every named node, and its mirror twin, at one shared value
// on an axis. The value applied is the on-step value closest to the request
// that keeps the body valid (ranges, symmetry and no folded face); between two
// equally close values, the one closer to the nodes' current value (or Mixed
// knob) wins. Positions are unchanged when no value is valid. X cannot be set
// on a centreline node; unknown node ids and non-finite requests are rejected.
export function setNodeAxis(
  nodes: readonly ModelNode[],
  positions: NodePositions,
  ids: readonly string[],
  axis: NodeAxis,
  request: number,
  objectId = PRIMARY_BODY_ID,
): NodePositions {
  if (!Number.isFinite(request))
    throw new RangeError("Requested value must be finite");
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const targets = ids.map((id) => {
    const node = byId.get(id);
    const position = positions[id];
    if (!node || !position) throw new RangeError(`Unknown node: ${id}`);
    if (axis === "x" && !node.mirror)
      throw new RangeError(`X is locked for a centreline node: ${id}`);
    return { node, position };
  });
  if (!targets.length) return positions;
  const { min, max, step } = AXIS_LIMITS[axis];
  const current = readout(
    targets.map(({ position }) => axisValue(position, axis)),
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
  for (const value of candidates) {
    const next = { ...positions };
    for (const { node, position } of targets) {
      if (axis === "x") {
        const side = Math.sign(position.x);
        next[node.id] = { ...position, x: side * value };
        if (node.mirror)
          next[node.mirror] = { ...next[node.mirror], x: -side * value };
      } else {
        next[node.id] = { ...position, [axis]: value };
        if (node.mirror)
          next[node.mirror] = { ...next[node.mirror], [axis]: value };
      }
    }
    if (shapeProblem(next, objectId) === null) return next;
  }
  return positions;
}
