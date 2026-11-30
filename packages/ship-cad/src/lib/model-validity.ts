import { isPanelFlat, nodeIndex, twinPanel } from "./model";
import {
  HEIGHT_MAX,
  HEIGHT_MIN,
  MIRROR_X_MIN,
  type Model,
  X_MAX,
  X_STEP,
  Y_MAX,
  Y_MIN,
  Y_STEP,
} from "./model-schema";
import { trianglesOverlap } from "./triangle-overlap";

// The Model spec's Validity rule. A model that breaks any of it is not
// restored, and an edit never commits one.

export type ModelValidity = { valid: boolean; issues: string[] };

const onStep = (value: number, step: number) =>
  Math.abs(value / step - Math.round(value / step)) < 1e-9;

// Identities, ownership, mirror twins and panels: what holds the model
// together, whatever its positions.
function structureIssues(model: Model): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  for (const { id } of [...model.parts, ...model.nodes, ...model.faces]) {
    if (seen.has(id)) issues.push(`Duplicate identity: ${id}`);
    seen.add(id);
  }
  const meshes = new Set(
    model.parts.filter((part) => part.kind === "mesh").map((part) => part.id),
  );
  const nodes = nodeIndex(model);
  for (const node of model.nodes) {
    if (!meshes.has(node.mesh))
      issues.push(`Node names no mesh in the model: ${node.id}`);
    if (node.mirror === null) continue;
    const twin = nodes.get(node.mirror);
    if (
      node.mirror === node.id ||
      !twin ||
      twin.mesh !== node.mesh ||
      twin.mirror !== node.id
    )
      issues.push(`Mirror twin does not name it back: ${node.id}`);
  }
  const faceMesh = new Map<string, string>();
  for (const face of model.faces) {
    faceMesh.set(face.id, face.mesh);
    if (!meshes.has(face.mesh))
      issues.push(`Face names no mesh in the model: ${face.id}`);
    if (
      new Set(face.nodes).size !== 3 ||
      face.nodes.some((id) => nodes.get(id)?.mesh !== face.mesh)
    )
      issues.push(`Face needs three different nodes of its mesh: ${face.id}`);
  }
  const paneled = new Set<string>();
  model.panels.forEach((panel, i) => {
    const label = `Panel ${i + 1}`;
    const owners = new Set(panel.faces.map((id) => faceMesh.get(id)));
    if (
      new Set(panel.faces).size !== panel.faces.length ||
      panel.faces.length < 2 ||
      owners.size !== 1 ||
      owners.has(undefined)
    )
      issues.push(`${label} needs two or more faces of one mesh`);
    for (const id of panel.faces) {
      if (paneled.has(id))
        issues.push(`${label} shares a face with another panel: ${id}`);
      paneled.add(id);
    }
  });
  return issues;
}

// Body shaping's Symmetry, Ranges and Valid shape rules for positions. The
// 0.5 height step is an edit rule, so any height in range is valid.
function positionIssues(model: Model): string[] {
  const issues: string[] = [];
  const nodes = nodeIndex(model);
  for (const node of model.nodes) {
    if (Math.abs(node.x) > X_MAX || node.y < Y_MIN || node.y > Y_MAX)
      issues.push(`Node out of range: ${node.id}`);
    if (node.z < HEIGHT_MIN || node.z > HEIGHT_MAX)
      issues.push(`Node height out of range: ${node.id}`);
    if (!onStep(node.x, X_STEP) || !onStep(node.y, Y_STEP))
      issues.push(`Node off the 0.25 step: ${node.id}`);
    if (node.mirror === null) {
      if (node.x !== 0)
        issues.push(`Centreline node off the centreline: ${node.id}`);
      continue;
    }
    if (Math.abs(node.x) < MIRROR_X_MIN)
      issues.push(`Mirrored node too near the centreline: ${node.id}`);
    const twin = nodes.get(node.mirror);
    if (twin && (twin.x !== -node.x || twin.y !== node.y || twin.z !== node.z))
      issues.push(`Mirror twins differ: ${node.id}`);
  }
  for (const face of model.faces) {
    const [a, b, c] = face.nodes.map((id) => nodes.get(id));
    if (!a || !b || !c) continue;
    // Outward +z winding has positive area in plan (CAD y points aft).
    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (!(area > 0)) issues.push(`Face folds or collapses: ${face.id}`);
  }
  for (let i = 0; i < model.faces.length; i++) {
    const face = model.faces[i];
    const a = face.nodes.flatMap((id) => {
      const node = nodes.get(id);
      return node ? [node] : [];
    });
    if (a.length !== 3) continue;
    for (let j = i + 1; j < model.faces.length; j++) {
      const other = model.faces[j];
      if (face.mesh !== other.mesh) continue;
      const b = other.nodes.flatMap((id) => {
        const node = nodes.get(id);
        return node ? [node] : [];
      });
      if (b.length === 3 && trianglesOverlap(a, b))
        issues.push(`Faces overlap: ${face.id}, ${other.id}`);
    }
  }
  return issues;
}

function panelIssues(model: Model): string[] {
  const issues: string[] = [];
  model.panels.forEach((panel, i) => {
    if (!twinPanel(model, panel))
      issues.push(`Panel ${i + 1} has no twin panel`);
    if (!isPanelFlat(model, panel)) issues.push(`Panel ${i + 1} is not flat`);
  });
  return issues;
}

// Every way the model breaks the Validity rule; valid when there is none.
export function validateModel(model: Model): ModelValidity {
  const structure = structureIssues(model);
  // Positions and panels are only judged on a model that holds together.
  const issues = structure.length
    ? structure
    : [...positionIssues(model), ...panelIssues(model)];
  return { valid: issues.length === 0, issues };
}

// The first way the model breaks the Validity rule, or null.
export function modelProblem(model: Model): string | null {
  return validateModel(model).issues[0] ?? null;
}
