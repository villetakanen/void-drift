import { MIRROR_X_MIN, type Model, X_MAX, Y_MAX, Y_MIN } from "./model-schema";
import { validateModel } from "./model-validity";

export type MeshBaseline = ReadonlyMap<string, { x: number; y: number }>;

export function captureMeshBaseline(
  model: Model,
  meshIds: readonly string[],
): MeshBaseline {
  const ids = new Set(meshIds);
  return new Map(
    model.nodes
      .filter((node) => ids.has(node.mesh))
      .map((node) => [node.id, { x: node.x, y: node.y }]),
  );
}

function transform(
  model: Model,
  meshIds: readonly string[],
  value: number,
  kind: "scale" | "move",
  baseline: MeshBaseline,
): Model {
  const ids = new Set(meshIds);
  const nodes = model.nodes.filter(
    (node) => ids.has(node.mesh) && baseline.has(node.id),
  );
  if (!nodes.length || !Number.isFinite(value)) return model;
  let min = kind === "scale" ? 0 : -Infinity;
  let max = Infinity;
  for (const node of nodes) {
    const { x, y } = baseline.get(node.id) ?? node;
    if (kind === "scale") {
      if (node.mirror !== null) min = Math.max(min, MIRROR_X_MIN / Math.abs(x));
      if (x !== 0) max = Math.min(max, X_MAX / Math.abs(x));
      if (y > 0) max = Math.min(max, Y_MAX / y);
      if (y < 0) max = Math.min(max, Y_MIN / y);
    } else {
      min = Math.max(min, Y_MIN - y);
      max = Math.min(max, Y_MAX - y);
    }
  }
  if (min > max) return model;
  const applied = Math.max(min, Math.min(max, value));
  const transformed = new Map(
    nodes.map((node) => {
      const { x, y } = baseline.get(node.id) ?? node;
      let nextX =
        kind === "scale"
          ? Math.max(-X_MAX, Math.min(X_MAX, x * applied))
          : node.x;
      if (
        kind === "scale" &&
        node.mirror !== null &&
        Math.abs(nextX) < MIRROR_X_MIN
      )
        nextX = Math.sign(x) * MIRROR_X_MIN;
      return [
        node.id,
        {
          ...node,
          x: nextX + 0,
          y:
            Math.max(
              Y_MIN,
              Math.min(Y_MAX, kind === "scale" ? y * applied : y + applied),
            ) + 0,
        },
      ] as const;
    }),
  );
  // Reconstruct locks from transformed anchors rather than amplifying their
  // existing floating-point error on each scale.
  const done = new Set<string>();
  const visiting = new Set<string>();
  function resolve(id: string) {
    const node = transformed.get(id);
    if (!node || done.has(id) || visiting.has(id)) return;
    visiting.add(id);
    const lock = node.edgeLock;
    if (lock && transformed.has(lock.start) && transformed.has(lock.end)) {
      resolve(lock.start);
      resolve(lock.end);
      const start = transformed.get(lock.start);
      const end = transformed.get(lock.end);
      if (start && end) {
        transformed.set(id, {
          ...node,
          x: start.x + lock.t * (end.x - start.x),
          y: start.y + lock.t * (end.y - start.y),
        });
      }
    }
    visiting.delete(id);
    done.add(id);
  }
  for (const node of nodes) resolve(node.id);
  const candidate = {
    ...model,
    nodes: model.nodes.map((node) => transformed.get(node.id) ?? node),
  };
  return validateModel(candidate).valid ? candidate : model;
}

export function scaleMeshesXY(
  model: Model,
  meshIds: readonly string[],
  factor: number,
  baseline: MeshBaseline = captureMeshBaseline(model, meshIds),
): Model {
  return transform(model, meshIds, factor, "scale", baseline);
}

export function moveMeshesY(
  model: Model,
  meshIds: readonly string[],
  deltaY: number,
  baseline: MeshBaseline = captureMeshBaseline(model, meshIds),
): Model {
  return transform(model, meshIds, deltaY, "move", baseline);
}
