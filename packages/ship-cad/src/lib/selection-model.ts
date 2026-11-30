import { hitTestFace } from "./body";
import { hitCockpit } from "./cockpit";
import { faceTwin, resolveFaces } from "./model";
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
  // Meshes and cockpits are both selected under the object kind.
  return model.parts;
}

// The elements of a kind in the model's stable order.
export function listElements(model: Model, kind: ElementKind): ElementRef[] {
  return idsOfKind(model, kind).map(({ id }) => ({ kind, id }));
}

// The opening selection: Node is active with the model's first node selected;
// no surface and no object is selected. Objects are the model's meshes and
// cockpits in their one stable order.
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
// number picks no node. Overlaps, shared edges and seams hit the last drawn face in
// model order; an Object hit is the object that owns the face hit.
export function hitTestElement(
  model: Model,
  point: CadPoint2D,
  mode: ElementKind,
  nodeTolerance: number,
): ElementRef | null {
  if (mode === "object") {
    for (let i = model.parts.length - 1; i >= 0; i--) {
      const part = model.parts[i];
      if (
        part.kind === "cockpit"
          ? hitCockpit(part, point)
          : hitTestFace(resolveFaces(model, part.id), point) !== null
      )
        return { kind: "object", id: part.id };
    }
    return null;
  }
  if (mode === "surface") {
    const index = hitTestFace(resolveFaces(model), point);
    if (index === null) return null;
    return { kind: "surface", id: model.faces[index].id };
  }
  if (!(Number.isFinite(nodeTolerance) && nodeTolerance > 0)) return null;
  // Nodes are drawn in model order; the last drawn hit wins, even when
  // another node's centre is closer. Keyboard traversal still uses all nodes.
  for (let i = model.nodes.length - 1; i >= 0; i--) {
    const node = model.nodes[i];
    if (Math.hypot(node.x - point.x, node.y - point.y) <= nodeTolerance)
      return { kind: "node", id: node.id };
  }
  return null;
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
    // A face that is its own twin has no other face to pair with.
    const twin = faceTwin(model, ref.id);
    return twin && twin !== ref.id ? { kind: "surface", id: twin } : null;
  }
  return null;
}
