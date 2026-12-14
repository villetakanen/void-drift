import {
  CIRCLE_MODEL_VERSION,
  CURRENT_MODEL_VERSION,
  elementIdSchema,
  laterVersion,
  type Model,
  type ModelPart,
  modelElements,
  NAME_MAX,
  newMeshName,
  opaqueLayers,
} from "./model-schema";

// Pure order logic for Layers. All parts share one order; a
// mesh's nodes and faces follow their mesh in the node and face orders.

export type MeshMove = "raise" | "lower";

export function deleteLayer(model: Model, id: string): Model {
  const index = model.parts.findIndex((part) => part.id === id);
  const layer = model.parts[index];
  if (!layer) return model;
  const parts = model.parts.filter((part) => part.id !== id);
  const next = { ...model, parts };
  const hidden = model[opaqueLayers];
  if (hidden)
    next[opaqueLayers] = hidden.map(({ before, record }) => ({
      before: before > index ? before - 1 : before,
      record,
    }));
  if (layer.kind !== "mesh") return next;

  const faces = model.faces.filter((face) => face.mesh !== id);
  const survivingFaces = new Set(faces.map((face) => face.id));
  // Every face in a panel belongs to the same mesh.
  return {
    ...next,
    faces,
    nodes: model.nodes.filter((node) => node.mesh !== id),
    panels: model.panels.filter((panel) => survivingFaces.has(panel.faces[0])),
  };
}

// Puts items into the order of their meshes, keeping the order inside each
// mesh's run.
function followMeshOrder<T extends { mesh: string }>(
  items: readonly T[],
  parts: readonly ModelPart[],
): T[] {
  const rank = new Map(parts.map((part, index) => [part.id, index]));
  return items
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        (rank.get(a.item.mesh) ?? 0) - (rank.get(b.item.mesh) ?? 0) ||
        a.index - b.index,
    )
    .map(({ item }) => item);
}

function withParts(model: Model, parts: ModelPart[]): Model {
  return {
    ...model,
    parts,
    nodes: followMeshOrder(model.nodes, parts),
    faces: followMeshOrder(model.faces, parts),
  };
}

// Insert immediately after the latest selected layer, or above the whole
// stack (including trailing opaque layers) when nothing is selected.
export function insertLayer(
  model: Model,
  selected: readonly string[],
  part: ModelPart,
): Model {
  const { id } = part;
  if (!elementIdSchema.safeParse(id).success)
    throw new RangeError("An identity is required");
  if (modelElements(model).some((item) => item.id === id))
    throw new RangeError(`Identity already in use: ${id}`);
  const chosen = new Set(selected);
  const last = model.parts.findLastIndex((item) => chosen.has(item.id));
  const parts = [...model.parts];
  parts.splice(last < 0 ? parts.length : last + 1, 0, part);
  const next = { ...model, parts };
  const hidden = model[opaqueLayers];
  if (part.kind === "circle")
    next.version = laterVersion(
      model.version ?? CURRENT_MODEL_VERSION,
      CIRCLE_MODEL_VERSION,
    );
  if (hidden && last >= 0)
    next[opaqueLayers] = hidden.map(({ before, record }) => ({
      before: before > last ? before + 1 : before,
      record,
    }));
  return next;
}

export function addMesh(
  model: Model,
  selected: readonly string[],
  id: string,
): Model {
  return insertLayer(model, selected, {
    kind: "mesh",
    id,
    colormap: "ship",
    name: newMeshName(
      model.parts.flatMap((part) => (part.kind === "mesh" ? part.name : [])),
    ),
  });
}

// Whether the move would change the order: a selected part has an unselected
// one after it (raise) or before it (lower).
export function canMove(
  model: Model,
  selected: readonly string[],
  move: MeshMove,
): boolean {
  const chosen = new Set(selected);
  const flags = model.parts.map((part) => chosen.has(part.id));
  const order = move === "raise" ? flags : [...flags].reverse();
  return order.some(
    (on, i) => on && order.slice(i + 1).some((other) => !other),
  );
}

// Moves each selected part one step: past the nearest unselected part after it
// (raise) or before it (lower). Selected parts keep their order among
// themselves, and so do the others. Returns the same model when nothing moves.
export function moveMeshes(
  model: Model,
  selected: readonly string[],
  move: MeshMove,
): Model {
  if (!canMove(model, selected, move)) return model;
  const chosen = new Set(selected);
  const parts = [...model.parts];
  const n = parts.length;
  const step = move === "raise" ? 1 : -1;
  for (let k = 0; k < n - 1; k++) {
    const i = move === "raise" ? n - 2 - k : k + 1;
    const j = i + step;
    if (chosen.has(parts[i].id) && !chosen.has(parts[j].id))
      [parts[i], parts[j]] = [parts[j], parts[i]];
  }
  return withParts(model, parts);
}

// Renames a layer to the typed text, trimmed and cut to the longest
// name. Text that is blank keeps the old name; so does an unknown identity.
export function renamePart(model: Model, id: string, text: string): Model {
  const name = text.trim().slice(0, NAME_MAX).trimEnd();
  const part = model.parts.find((item) => item.id === id);
  if (!name || !part || part.name === name) return model;
  return {
    ...model,
    parts: model.parts.map((item) =>
      item.id === id ? { ...item, name } : item,
    ),
  };
}
