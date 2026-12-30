import { nodeIndex } from "./model";
import type { Model, ModelNode } from "./model-schema";
import { surfaceUnit } from "./surface-units";

export function nodeProfiles(model: Model, selected: ModelNode) {
  const nodes = nodeIndex(model);
  const seen = new Set<string>();
  return model.faces.flatMap((face) => {
    if (seen.has(face.id) || !face.nodes.includes(selected.id)) return [];
    const ids = surfaceUnit(model, face.id);
    for (const id of ids) seen.add(id);
    const faces = model.faces.filter((item) => ids.includes(item.id));
    const section = new Set(faces.flatMap((item) => item.nodes));
    // Measure from the lowest point of the whole section, including linked
    // faces that do not touch the selected node.
    const vertices = model.nodes.filter((node) => section.has(node.id));
    const baseline = Math.min(...vertices.map((node) => node.z));
    return [
      {
        numbers: faces.map((item) => model.faces.indexOf(item) + 1),
        triangles: faces.map((item) =>
          item.nodes.flatMap((id) => nodes.get(id) ?? []),
        ),
        base: vertices.filter((node) => node.z === baseline),
        baseline,
        rise: selected.z - baseline,
      },
    ];
  });
}
