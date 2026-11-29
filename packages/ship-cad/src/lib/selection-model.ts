import { hitTestFace } from "./body";
import type { CadPoint2D, Model } from "./model-schema";
import { createSelectionState, replaceSelection } from "./selection";
import {
  ELEMENT_KINDS,
  type ElementKind,
  type ElementRef,
  type SelectionState,
} from "./selection-schema";

// Selection's reads of the model: resolving, listing, hit-testing, mirror pairs.

function idsOfKind(model: Model, kind: ElementKind): readonly { id: string }[] {
  if (kind === "node") return model.nodes;
  if (kind === "surface") return model.faces;
  return model.objects;
}

// The elements of a kind in the model's stable order.
export function listElements(model: Model, kind: ElementKind): ElementRef[] {
  return idsOfKind(model, kind).map(({ id }) => ({ kind, id }));
}

// The opening selection: Node is active with the model's first node selected;
// no surface and no object is selected.
export function openingSelection(model: Model): SelectionState {
  return replaceSelection(
    createSelectionState("node"),
    listElements(model, "node").slice(0, 1),
  );
}

export function resolvesInModel(model: Model, ref: ElementRef): boolean {
  return idsOfKind(model, ref.kind).some(({ id }) => id === ref.id);
}

// A predicate for `dropUnresolved`. The ids of each kind are indexed once.
export function modelResolver(model: Model): (ref: ElementRef) => boolean {
  const known = Object.fromEntries(
    ELEMENT_KINDS.map((kind) => [
      kind,
      new Set(idsOfKind(model, kind).map(({ id }) => id)),
    ]),
  ) as Record<ElementKind, Set<string>>;
  return (ref) => known[ref.kind].has(ref.id);
}

// The element a CAD point hits for a mode's kind, or null. `nodeTolerance` is
// the node pick radius in CAD units; a tolerance that is not a positive finite
// number picks no node. A point on a shared edge or seam hits the first face in
// model order; an Object hit is the object that owns the face hit.
export function hitTestElement(
  model: Model,
  point: CadPoint2D,
  mode: ElementKind,
  nodeTolerance: number,
): ElementRef | null {
  if (mode === "surface" || mode === "object") {
    const index = hitTestFace(model.faces, point);
    if (index === null) return null;
    const face = model.faces[index];
    if (mode === "surface") return { kind: "surface", id: face.id };
    return model.objects.some(({ id }) => id === face.objectId)
      ? { kind: "object", id: face.objectId }
      : null;
  }
  if (!(Number.isFinite(nodeTolerance) && nodeTolerance > 0)) return null;
  let best: { id: string; distance: number } | null = null;
  for (const node of model.nodes) {
    const distance = Math.hypot(node.x - point.x, node.y - point.y);
    if (distance <= nodeTolerance && (!best || distance < best.distance))
      best = { id: node.id, distance };
  }
  return best ? { kind: "node", id: best.id } : null;
}

// The mirror twin of a node or face, or null when it has none or the reference
// does not resolve. Objects have no mirror twin.
export function mirrorOf(model: Model, ref: ElementRef): ElementRef | null {
  if (ref.kind === "node") {
    const mirror = model.nodes.find((n) => n.id === ref.id)?.mirror;
    return mirror && resolvesInModel(model, { kind: "node", id: mirror })
      ? { kind: "node", id: mirror }
      : null;
  }
  if (ref.kind === "surface") {
    const face = model.faces.find((f) => f.id === ref.id);
    if (!face) return null;
    // A centreline node (no mirror) is its own twin across the centreline.
    const across = (id: string) =>
      model.nodes.find((n) => n.id === id)?.mirror ?? id;
    // A face spans nodes a to b; its twin spans across(b) to across(a).
    const a = across(face.edge[0]);
    const b = across(face.edge[1]);
    const twin = model.faces.find((f) => f.edge[0] === b && f.edge[1] === a);
    return twin && twin.id !== face.id
      ? { kind: "surface", id: twin.id }
      : null;
  }
  return null;
}
