import { faceTwin } from "./model";
import type { Model } from "./model-schema";
import { modelProblem } from "./model-validity";
import { surfaceUnit } from "./surface-units";

export function removeFootprint(model: Model, id: string): Set<string> {
  return new Set(
    surfaceUnit(model, id).flatMap((face) => {
      const twin = faceTwin(model, face);
      return twin ? [face, ...surfaceUnit(model, twin)] : [face];
    }),
  );
}

export function removeFace(model: Model, id: string): Model {
  const next = withoutFootprint(model, id);
  return next.faces.some((face) => face.curves?.length) && modelProblem(next)
    ? model
    : next;
}

function withoutFootprint(model: Model, id: string): Model {
  if (!model.faces.some((face) => face.id === id)) return model;
  const removed = removeFootprint(model, id);
  const faces = model.faces.filter((face) => !removed.has(face.id));
  const nodesUsedByRemovedFaces = new Set(
    model.faces
      .filter((face) => removed.has(face.id))
      .flatMap((face) => face.nodes),
  );
  const stillUsed = new Set(faces.flatMap((face) => face.nodes));
  const qualifies = (id: string) =>
    nodesUsedByRemovedFaces.has(id) && !stillUsed.has(id);
  const nodes = model.nodes.filter(
    (node) =>
      !qualifies(node.id) || (node.mirror !== null && !qualifies(node.mirror)),
  );
  const surviving = new Set(nodes.map((node) => node.id));
  const unlock = new Set<string>();
  for (const node of nodes) {
    if (
      node.edgeLock &&
      (!surviving.has(node.edgeLock.start) || !surviving.has(node.edgeLock.end))
    ) {
      unlock.add(node.id);
      if (node.mirror) unlock.add(node.mirror);
    }
  }
  return {
    ...model,
    nodes: nodes.map((node) => {
      if (!unlock.has(node.id)) return node;
      const { edgeLock: _lock, ...free } = node;
      return free;
    }),
    faces,
    panels: model.panels.filter((panel) =>
      panel.faces.every((face) => !removed.has(face)),
    ),
  };
}
