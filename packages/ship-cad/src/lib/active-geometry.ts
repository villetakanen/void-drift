import type { Model } from "./model-schema";

// A read-only view for geometry selection. The document remains the source for edits.
export function activeGeometry(model: Model, activeId: string | null): Model {
  const part = model.parts.find(
    (item) => item.id === activeId && item.kind === "mesh",
  );
  const nodes = part ? model.nodes.filter((node) => node.mesh === part.id) : [];
  const faces = part ? model.faces.filter((face) => face.mesh === part.id) : [];
  const faceIds = new Set(faces.map((face) => face.id));
  return {
    ...model,
    parts: part ? [part] : [],
    nodes,
    faces,
    panels: model.panels.filter((panel) =>
      panel.faces.every((id) => faceIds.has(id)),
    ),
  };
}
