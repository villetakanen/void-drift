import type { CadPoint2D } from "./model";
import {
  type Model,
  type ModelFace,
  type ModelNode,
  modelElements,
  X_MAX,
  X_STEP,
  Y_MAX,
  Y_MIN,
  Y_STEP,
} from "./model-schema";
import { modelProblem } from "./model-validity";
import { snapToStep } from "./node-position";
import { trianglesOverlap } from "./triangle-overlap";

export type AddFacePoint =
  | { kind: "node"; id: string }
  | { kind: "position"; x: number; y: number };
export type AddFaceRefusal =
  | "This face would invalidate a curved boundary or its guide."
  | "These points are in a line."
  | "This face already exists."
  | "This face would overlap another face of the mesh."
  | "This face would overlap its mirror twin.";
export type AddFaceAssessment =
  | { ok: false; reason: AddFaceRefusal }
  | {
      ok: true;
      model: Model;
      points: [string, string, string];
      faces: string[];
    };

export function snapAddFacePosition(point: CadPoint2D): CadPoint2D {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y))
    throw new RangeError("Position must be finite");
  return {
    x: Math.max(-X_MAX, Math.min(X_MAX, snapToStep(point.x, X_STEP))) + 0,
    y: Math.max(Y_MIN, Math.min(Y_MAX, snapToStep(point.y, Y_STEP))) + 0,
  };
}

const area = (a: CadPoint2D, b: CadPoint2D, c: CadPoint2D) =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const same = (a: readonly string[], b: readonly string[]) =>
  a.every((id) => b.includes(id));

function insertAfterRun<T extends { mesh: string }>(
  model: Model,
  items: T[],
  mesh: string,
  added: T[],
): T[] {
  const order = model.parts
    .filter((part) => part.kind === "mesh")
    .map((part) => part.id);
  const target = order.indexOf(mesh);
  const next = items.findIndex((item) => order.indexOf(item.mesh) > target);
  const at = next < 0 ? items.length : next;
  return [...items.slice(0, at), ...added, ...items.slice(at)];
}

// The caller supplies a never-before-used operation token. It must remain the
// same for preview and commit, and must not be reused after a committed edit.
// Invalid target, node or identity inputs are programmer errors, not refusals.
export function assessAddFace(
  model: Model,
  mesh: string,
  points: readonly [AddFacePoint, AddFacePoint, AddFacePoint],
  token: string,
): AddFaceAssessment {
  if (!model.parts.some((part) => part.kind === "mesh" && part.id === mesh))
    throw new RangeError(`Unknown mesh: ${mesh}`);
  if (!token) throw new RangeError("An identity token is required");
  const used = new Set(modelElements(model).map((item) => item.id));
  let serial = 0;
  const id = () => {
    const next = `${mesh}/${token}/${++serial}`;
    if (used.has(next))
      throw new RangeError(`Identity already in use: ${next}`);
    used.add(next);
    return next;
  };
  const existing = model.nodes.filter((node) => node.mesh === mesh);
  const added: ModelNode[] = [];
  const resolved = points.map((point) => {
    if (point.kind === "node") {
      const node = existing.find((item) => item.id === point.id);
      if (!node) throw new RangeError(`Unknown target node: ${point.id}`);
      return node;
    }
    const at = snapAddFacePosition(point);
    const found = [...existing, ...added].find(
      (node) => node.x === at.x && node.y === at.y,
    );
    if (found) return found;
    const nodeId = id();
    const twinId = at.x === 0 ? null : id();
    const node: ModelNode = { id: nodeId, mesh, ...at, z: 0, mirror: twinId };
    added.push(node);
    if (twinId)
      added.push({ id: twinId, mesh, x: -at.x, y: at.y, z: 0, mirror: nodeId });
    return node;
  }) as [ModelNode, ModelNode, ModelNode];
  const allNodes = [...existing, ...added];
  const twins = resolved.map(
    (node) =>
      allNodes.find(
        (item) => item.id === (node.mirror ?? node.id),
      ) as ModelNode,
  ) as [ModelNode, ModelNode, ModelNode];
  const ids = resolved.map((node) => node.id) as [string, string, string];
  const twinIds = twins.map((node) => node.id) as [string, string, string];
  if (area(...resolved) === 0)
    return { ok: false, reason: "These points are in a line." };
  const self = same(ids, twinIds);
  const oldFaces = model.faces.filter((face) => face.mesh === mesh);
  if (
    oldFaces.some((face) => same(face.nodes, ids) || same(face.nodes, twinIds))
  )
    return { ok: false, reason: "This face already exists." };
  const byId = new Map(allNodes.map((node) => [node.id, node]));
  if (
    oldFaces.some((face) => {
      if (face.curves?.length) return false;
      const vertices = face.nodes.map(
        (nodeId) => byId.get(nodeId) as ModelNode,
      );
      return (
        trianglesOverlap(resolved, vertices) ||
        (!self && trianglesOverlap(twins, vertices))
      );
    })
  )
    return {
      ok: false,
      reason: "This face would overlap another face of the mesh.",
    };
  if (!self && trianglesOverlap(resolved, twins))
    return { ok: false, reason: "This face would overlap its mirror twin." };
  const face = (nodes: [ModelNode, ModelNode, ModelNode]): ModelFace => ({
    id: id(),
    mesh,
    nodes: (area(...nodes) > 0 ? nodes : [nodes[0], nodes[2], nodes[1]]).map(
      (node) => node.id,
    ) as ModelFace["nodes"],
  });
  const faces = [face(resolved), ...(!self ? [face(twins)] : [])];
  const next = {
    ...model,
    nodes: insertAfterRun(model, model.nodes, mesh, added),
    faces: insertAfterRun(model, model.faces, mesh, faces),
  };
  if (oldFaces.some((face) => face.curves?.length)) {
    const problem = modelProblem(next);
    if (problem)
      return {
        ok: false,
        reason: problem.startsWith("Faces overlap")
          ? "This face would overlap another face of the mesh."
          : "This face would invalidate a curved boundary or its guide.",
      };
  }
  return {
    ok: true,
    model: next,
    points: ids,
    faces: faces.map((item) => item.id),
  };
}
