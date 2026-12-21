import { faceTwin, panelOfFace, panelPlane, twinPanel } from "./model";
import type { Model, Panel } from "./model-schema";
import { modelProblem } from "./model-validity";
import { adjustHeights, exactHeight } from "./panel-flatness";

// The Link and Unlink commands of Panels, kept free of UI state. Both take the
// selected faces in selection order and leave the selection's faces selected.

// Whether Link can be chosen for the selected faces. Unavailable: fewer than
// two faces, all already in one panel, or faces of more than one mesh.
// Refused: Panel flatness refuses the link, so Surface options shows it
// blocked with its explanation.
export type LinkState = "unavailable" | "refused" | "available";

export type LinkResult = {
  model: Model;
  // Every face of the new panel, in model face order; the selection given
  // when the link is not made.
  selection: string[];
};

type LinkPlan =
  | { state: "unavailable" | "refused" }
  | {
      state: "available";
      model: Model;
      selection: string[];
    };

// The selected units in selection order: a face's panel, or the face alone.
function unitsOf(model: Model, faces: readonly string[]): string[][] {
  const units: string[][] = [];
  const seen = new Set<string>();
  for (const id of faces) {
    if (seen.has(id)) continue;
    const unit = panelOfFace(model, id)?.faces ?? [id];
    for (const face of unit) seen.add(face);
    units.push([...unit]);
  }
  return units;
}

// The faces in model face order.
const inFaceOrder = (model: Model, faces: ReadonlySet<string>): string[] =>
  model.faces.filter((face) => faces.has(face.id)).map((face) => face.id);

function planLink(model: Model, faces: readonly string[]): LinkPlan {
  const meshOf = new Map(model.faces.map((face) => [face.id, face.mesh]));
  for (const id of faces)
    if (!meshOf.has(id)) throw new RangeError(`Unknown face: ${id}`);
  const units = unitsOf(model, faces);
  const linked = new Set(units.flat());
  const meshes = new Set([...linked].map((id) => meshOf.get(id)));
  if (new Set(faces).size < 2 || units.length < 2 || meshes.size !== 1)
    return { state: "unavailable" };

  // The new panel and its twin; one panel when it holds a face and its twin.
  const twins = new Set<string>();
  for (const id of linked) {
    const twin = faceTwin(model, id);
    if (twin === null) return { state: "refused" };
    twins.add(twin);
  }
  const ownTwin = [...linked].some((id) => twins.has(id));
  const panel: Panel = {
    faces: inFaceOrder(
      model,
      ownTwin ? new Set([...linked, ...twins]) : linked,
    ),
  };
  const twin: Panel | null = ownTwin
    ? null
    : { faces: inFaceOrder(model, twins) };

  // The first-selected unit's plane, levelled across the ship for a panel
  // that is its own twin. The model's twin panel of every panel ensures the
  // twin panel's plane is the mirror of this one.
  const plane = panelPlane(model, { faces: units[0] });
  if (!plane) return { state: "refused" };
  const { a, b, c } = ownTwin ? { ...plane, a: 0 } : plane;
  const pinned = new Map<string, number>();
  const facesById = new Map(model.faces.map((face) => [face.id, face]));
  const nodes = new Map(model.nodes.map((node) => [node.id, node]));
  for (const id of panel.faces)
    for (const nodeId of facesById.get(id)?.nodes ?? []) {
      const node = nodes.get(nodeId);
      if (!node) continue;
      const height = a * node.x + b * node.y + c;
      // A node already on the plane keeps its height, on step or not.
      const z =
        Math.abs(height - node.z) <= 1e-9 ? node.z : exactHeight(height);
      // Mirrored nodes of one panel that the plane gives different heights
      // break symmetry: no panel can be made.
      const set = pinned.get(nodeId);
      if (set !== undefined && Math.abs(set - z) > 1e-9)
        return { state: "refused" };
      pinned.set(nodeId, z);
      if (node.mirror) {
        const across = pinned.get(node.mirror);
        if (across !== undefined && Math.abs(across - z) > 1e-9)
          return { state: "refused" };
        pinned.set(node.mirror, z);
      }
    }

  // Replace every panel holding a linked face or its twin, at the place of
  // the first one replaced.
  const replaced = new Set([...linked, ...twins]);
  const kept: Panel[] = [];
  let at = -1;
  model.panels.forEach((existing) => {
    if (existing.faces.some((id) => replaced.has(id))) {
      if (at < 0) at = kept.length;
    } else kept.push(existing);
  });
  if (at < 0) at = kept.length;
  const made = twin ? [panel, twin] : [panel];
  const first = facesById.get(faces[0])?.shadeAdjustment;
  const counterpart = faceTwin(model, faces[0]);
  const across = counterpart
    ? facesById.get(counterpart)?.shadeAdjustment
    : undefined;
  const linkedModel: Model = {
    ...model,
    faces: model.faces.map((face) => {
      if (!replaced.has(face.id)) return face;
      const shadeAdjustment = !twin || linked.has(face.id) ? first : across;
      if (face.shadeAdjustment === shadeAdjustment) return face;
      const { shadeAdjustment: previous, ...rest } = face;
      return shadeAdjustment === undefined
        ? rest
        : { ...rest, shadeAdjustment };
    }),
    panels: [...kept.slice(0, at), ...made, ...kept.slice(at)],
  };
  const next = adjustHeights(linkedModel, { pinned });
  if (!next || modelProblem(next) !== null) return { state: "refused" };
  return { state: "available", model: next, selection: [...panel.faces] };
}

// Whether Link is available, refused or unavailable for the selected faces.
export function linkState(model: Model, faces: readonly string[]): LinkState {
  return planLink(model, faces).state;
}

// True when Panel flatness refuses linking the selected faces: no panel is
// made and the model stays as it is.
export function linkRefusal(model: Model, faces: readonly string[]): boolean {
  return linkState(model, faces) === "refused";
}

// Link: one panel of the selected faces and its twin panel, with selected
// panels merged in. The first-selected unit keeps its plane and every other
// node of the new panel moves in `z` onto it, other panels following under
// Panel flatness. Unchanged when Link is unavailable or refused.
export function link(model: Model, faces: readonly string[]): LinkResult {
  const plan = planLink(model, faces);
  return plan.state === "available"
    ? { model: plan.model, selection: plan.selection }
    : { model, selection: [...faces] };
}

// Whether Unlink is available: a selected face belongs to a panel.
export function canUnlink(model: Model, faces: readonly string[]): boolean {
  return faces.some((id) => panelOfFace(model, id) !== null);
}

// Unlink: removes every panel holding a selected face, with its twin panel.
// No node moves and the selection stays as it is.
export function unlink(model: Model, faces: readonly string[]): Model {
  const removed = new Set<Panel>();
  for (const id of faces) {
    const panel = panelOfFace(model, id);
    if (!panel) continue;
    removed.add(panel);
    const twin = twinPanel(model, panel);
    if (twin) removed.add(twin);
  }
  if (!removed.size) return model;
  return {
    ...model,
    panels: model.panels.filter((panel) => !removed.has(panel)),
  };
}
