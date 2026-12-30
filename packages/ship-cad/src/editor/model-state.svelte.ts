import type { CockpitId } from "@void-drift/design-system/cockpits";
import { type AddFacePoint, assessAddFace } from "../lib/add-face";
import { PRIMARY_BODY_ID, seedModel } from "../lib/body";
import { addCircle, setCircleAppearance, setCircleAxis } from "../lib/circle";
import { addCockpit, setCockpitAxis, setCockpitType } from "../lib/cockpit";
import { pullCurve, straightenCurve } from "../lib/curve-geometry";
import {
  addMesh,
  deleteLayer,
  type MeshMove,
  moveMeshes,
  renamePart,
} from "../lib/mesh-order";
import {
  addMeshStamp,
  type MeshStampPatch,
  removeMeshStamp,
  updateMeshStamp,
} from "../lib/mesh-stamps";
import {
  type MeshBaseline,
  moveMeshesY,
  scaleMeshesXY,
} from "../lib/mesh-transform";
import type {
  CircleAppearance,
  CircleAxis,
  CockpitPart,
  ColormapId,
  FaceCurve,
  Light,
  MeshStamp,
  Model,
  NodeAxis,
  StabilizerPair,
} from "../lib/model-schema";
import { validateModel } from "../lib/model-validity";
import { editNodeAxis, setNodeSlide, unlockNodes } from "../lib/node-position";
import type { FlatnessChoice } from "../lib/panel-flatness";
import { link, unlink } from "../lib/panels";
import { movePlacedLayer } from "../lib/placed-layer";
import { removeFace } from "../lib/remove-face";
import { previewSplitEdge, type SplitEdge } from "../lib/split-edge";
import { adjustSurfaceShade } from "../lib/surface-units";

// The node the shoulder handle edits.
export const SHOULDER_HANDLE_NODE = `${PRIMARY_BODY_ID}/starboard-shoulder`;

// One pointer drag of a node edit, such as the shoulder handle or a Node
// options slider. It holds the choice of nodes Panel flatness made at the
// drag's first step that asked for a change, so every later step moves the
// same nodes. The editor starts one on press and drops it on release, cancel
// or mode change; keyboard steps and single changes pass none.
export type NodeDrag = { choice?: FlatnessChoice };

// Models contain JSON-shaped data; compare keys without relying on their order.
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = Object.keys(a);
  const right = Object.keys(b);
  if (left.length !== right.length) return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  return left.every(
    (key) => Object.hasOwn(y, key) && sameValue(x[key], y[key]),
  );
}

// Owns the model, the one source of every node's position, so a model change
// has one place where it is committed. Each setter applies the closest valid
// value and calls `onChange`; completed edits also call `onCommit`. The editor
// passes the selection's `revalidate`.
export class ShipCadModelState {
  // Replaced whole on every change, so no deep proxy.
  #model = $state.raw<Model>() as Model;
  readonly #onChange: () => void;
  readonly #onCommit: (model: Model) => void;

  // Cockpits are placed after the seeded mesh, so they draw over it. A model
  // that breaks the Validity rule, such as one with a repeated identity, is
  // refused.
  constructor(
    onChange: () => void,
    cockpits: CockpitPart[] = [],
    restored: Model | null = null,
    onCommit: (model: Model) => void = () => {},
  ) {
    const seed = seedModel();
    const model = restored ?? { ...seed, parts: [...seed.parts, ...cockpits] };
    const { issues } = validateModel(model);
    if (issues.length) throw new Error(`Invalid model: ${issues.join("; ")}`);
    this.#model = model;
    this.#onChange = onChange;
    this.#onCommit = onCommit;
  }

  #undo = $state.raw<{ before: Model; after: Model; label: string }[]>([]);
  #redo = $state.raw<{ before: Model; after: Model; label: string }[]>([]);
  #gesture = $state.raw<{ before: Model; label: string | null } | null>(null);

  get undoLabel(): string | null {
    return this.#undo.at(-1)?.label ?? null;
  }
  get redoLabel(): string | null {
    return this.#redo.at(-1)?.label ?? null;
  }
  get inGesture(): boolean {
    return this.#gesture !== null;
  }

  beginGesture() {
    if (!this.#gesture) this.#gesture = { before: this.#model, label: null };
  }
  finishGesture() {
    const gesture = this.#gesture;
    if (!gesture) return;
    this.#gesture = null;
    if (sameValue(gesture.before, this.#model)) return;
    this.#record(gesture.before, this.#model, gesture.label ?? "edit model");
    this.#onCommit(this.#model);
  }
  cancelGesture() {
    const gesture = this.#gesture;
    if (!gesture) return;
    this.#gesture = null;
    if (this.#model !== gesture.before) {
      this.#model = gesture.before;
      this.#onChange();
    }
  }
  undo() {
    if (this.#gesture) {
      this.cancelGesture();
      return;
    }
    const entry = this.#undo.at(-1);
    if (!entry) return;
    this.#undo = this.#undo.slice(0, -1);
    this.#redo = [...this.#redo, entry];
    this.#restore(entry.before);
  }
  redo() {
    if (this.#gesture) {
      this.cancelGesture();
      return;
    }
    const entry = this.#redo.at(-1);
    if (!entry) return;
    this.#redo = this.#redo.slice(0, -1);
    this.#undo = [...this.#undo, entry];
    this.#restore(entry.after);
  }
  #restore(model: Model) {
    this.#model = model;
    this.#onChange();
    this.#onCommit(model);
  }
  #record(before: Model, after: Model, label: string) {
    this.#undo = [...this.#undo, { before, after, label }].slice(-100);
    this.#redo = [];
  }
  #commit(label: string, model: Model) {
    if (model === this.#model) return;
    if (!this.#gesture && sameValue(model, this.#model)) return;
    const before = this.#model;
    this.#model = model;
    if (this.#gesture) {
      this.#gesture = { ...this.#gesture, label: this.#gesture.label ?? label };
      this.#onChange();
      return;
    }
    this.#record(before, model, label);
    this.#onChange();
    this.#onCommit(model);
  }

  get model(): Model {
    return this.#model;
  }
  // The shoulder pair's distance from the centreline.
  get shoulderWidth(): number {
    const node = this.#model.nodes.find((n) => n.id === SHOULDER_HANDLE_NODE);
    return Math.abs(node?.x ?? 0);
  }

  // Sets one axis of each named node, and its mirror twin, to one shared value:
  // the closest valid on-step value to the request. A drag keeps the choice
  // of nodes its first step made.
  setNodeAxis(
    ids: readonly string[],
    axis: NodeAxis,
    value: number,
    drag?: NodeDrag,
  ) {
    const { model, choice } = editNodeAxis(
      this.#model,
      ids,
      axis,
      value,
      drag?.choice,
    );
    if (drag && !drag.choice && choice) drag.choice = choice;
    this.#commit("move node", model);
  }
  setNodeSlide(ids: readonly string[], ratio: number) {
    this.#commit("move node", setNodeSlide(this.#model, ids, ratio));
  }

  unlockNodes(ids: readonly string[]) {
    this.#commit("unlock nodes", unlockNodes(this.#model, ids));
  }

  previewCurve(target: FaceCurve, reach: number) {
    if (!this.#gesture) throw new Error("Curve preview needs a gesture");
    const base = this.#gesture.before;
    const result =
      reach > 0
        ? pullCurve(base, target, reach)
        : { model: base, reason: null };
    this.#commit("curve edge", result.model);
    return result.reason;
  }

  straighten(target: FaceCurve) {
    const result = straightenCurve(this.#model, target);
    if (!result.reason) this.#commit("straighten edge", result.model);
    return result.reason;
  }

  splitEdge(edge: SplitEdge, aimedRatio: number) {
    const result = previewSplitEdge(
      this.#model,
      edge,
      aimedRatio,
      `split-edge-${crypto.randomUUID()}`,
    );
    if (result.ok) this.#commit("split edge", result.model);
    return result;
  }

  setShoulderWidth(width: number, drag?: NodeDrag) {
    this.setNodeAxis([SHOULDER_HANDLE_NODE], "x", width, drag);
  }

  addFace(
    mesh: string,
    points: [AddFacePoint, AddFacePoint, AddFacePoint],
    token: string,
  ) {
    const result = assessAddFace(this.#model, mesh, points, token);
    if (result.ok) this.#commit("add face", result.model);
    return result;
  }

  // Adds an empty mesh directly after the latest selected part, or last, and
  // returns its fresh identity.
  addMesh(selected: readonly string[]): string {
    const id = `mesh-${crypto.randomUUID()}`;
    this.#commit("add layer", addMesh(this.#model, selected, id));
    return id;
  }

  addStabilizer(x: number, y: number): number {
    const pairs = this.#model.stabilizers ?? [];
    this.#commit("add stabilizer", {
      ...this.#model,
      stabilizers: [...pairs, { x: Math.abs(x), y, aim: 90, side: 1 }],
    });
    return pairs.length;
  }

  updateStabilizer(index: number, patch: Partial<StabilizerPair>) {
    const pairs = this.#model.stabilizers ?? [];
    if (
      !pairs[index] ||
      Object.values(patch).some((value) => !Number.isFinite(value))
    )
      return;
    const next = pairs.map((pair, i) =>
      i === index ? { ...pair, ...patch } : pair,
    );
    this.#commit("edit stabilizer", { ...this.#model, stabilizers: next });
  }

  deleteStabilizer(index: number) {
    const pairs = this.#model.stabilizers ?? [];
    if (!pairs[index]) return;
    let next = pairs.filter((_, i) => i !== index);
    if (index === 0 && next[0]?.side === -1)
      next = next.map((pair) => ({
        ...pair,
        side: (pair.side * -1) as 1 | -1,
      }));
    this.#commit("delete stabilizer", { ...this.#model, stabilizers: next });
  }

  setLight(patch: Partial<Light>) {
    const current = this.#model.light;
    const light = { ...current, ...patch };
    if (
      light.direction === current.direction &&
      light.elevation === current.elevation &&
      (light.response ?? "classic") === (current.response ?? "classic") &&
      (light.contrast ?? 100) === (current.contrast ?? 100)
    )
      return;
    this.#commit("adjust lighting", { ...this.#model, light });
  }

  setColormap(ids: readonly string[], colormap: ColormapId) {
    const selected = new Set(ids);
    if (
      !this.#model.parts.some(
        (part) =>
          part.kind !== "cockpit" &&
          selected.has(part.id) &&
          part.colormap !== colormap,
      )
    )
      return;
    this.#commit("recolour layer", {
      ...this.#model,
      parts: this.#model.parts.map((part) =>
        part.kind !== "cockpit" &&
        selected.has(part.id) &&
        part.colormap !== colormap
          ? { ...part, colormap }
          : part,
      ),
    });
  }

  addMeshStamp(meshId: string, input: Omit<MeshStamp, "id">): string | null {
    const id = `stamp-${crypto.randomUUID()}`;
    const next = addMeshStamp(this.#model, meshId, { ...input, id });
    if (next === this.#model) return null;
    this.#commit("add stamp", next);
    return id;
  }

  updateMeshStamp(meshId: string, id: string, patch: MeshStampPatch): void {
    this.#commit("edit stamp", updateMeshStamp(this.#model, meshId, id, patch));
  }

  removeMeshStamp(meshId: string, id: string): void {
    this.#commit("remove stamp", removeMeshStamp(this.#model, meshId, id));
  }

  addCircle(selected: readonly string[]): string {
    const id = `circle-${crypto.randomUUID()}`;
    this.#commit("add layer", addCircle(this.#model, selected, id));
    return id;
  }

  setCircleAxis(ids: readonly string[], axis: CircleAxis, value: number) {
    this.#commit("move layer", setCircleAxis(this.#model, ids, axis, value));
  }

  setCircleAppearance(ids: readonly string[], appearance: CircleAppearance) {
    this.#commit(
      "edit layer",
      setCircleAppearance(this.#model, ids, appearance),
    );
  }

  addCockpit(selected: readonly string[], cockpit?: CockpitId): string {
    const id = `cockpit-${crypto.randomUUID()}`;
    this.#commit("add layer", addCockpit(this.#model, selected, id, cockpit));
    return id;
  }

  setCockpitType(ids: readonly string[], cockpit: CockpitId) {
    this.#commit("edit cockpit", setCockpitType(this.#model, ids, cockpit));
  }

  setCockpitAxis(ids: readonly string[], axis: "x" | "y", value: number) {
    this.#commit("move layer", setCockpitAxis(this.#model, ids, axis, value));
  }

  movePlacedLayer(id: string, x: number, y: number) {
    this.#commit("move layer", movePlacedLayer(this.#model, id, x, y));
  }

  deleteLayer(id: string) {
    this.#commit("delete layer", deleteLayer(this.#model, id));
  }

  scaleMeshesXY(ids: readonly string[], factor: number) {
    this.#commit("scale meshes", scaleMeshesXY(this.#model, ids, factor));
  }

  scaleMeshesFrom(base: MeshBaseline, ids: readonly string[], factor: number) {
    this.#commit("scale meshes", scaleMeshesXY(this.#model, ids, factor, base));
  }

  moveMeshesY(ids: readonly string[], delta: number) {
    this.#commit("move meshes", moveMeshesY(this.#model, ids, delta));
  }

  moveMeshesYFrom(base: MeshBaseline, ids: readonly string[], delta: number) {
    this.#commit("move meshes", moveMeshesY(this.#model, ids, delta, base));
  }

  // Raise or Lower: moves the selected layers one step.
  moveMeshes(selected: readonly string[], move: MeshMove) {
    this.#commit("move layers", moveMeshes(this.#model, selected, move));
  }

  // Renames a layer; blank text keeps the old name.
  renamePart(id: string, text: string) {
    this.#commit("rename layer", renamePart(this.#model, id, text));
  }

  removeFace(id: string) {
    const next = removeFace(this.#model, id);
    this.#commit("remove face", next);
  }

  adjustSurfaceShade(id: string, command: "darker" | "auto" | "lighter") {
    this.#commit(
      "adjust surface shade",
      adjustSurfaceShade(this.#model, id, command),
    );
  }

  // Links the selected faces, given in selection order, into one panel and
  // its twin panel. Returns the faces the selection holds afterwards: every
  // face of the new panel, or the given faces when Link is unavailable or
  // refused and the model is unchanged.
  link(faces: readonly string[]): string[] {
    const result = link(this.#model, faces);
    this.#commit("link faces", result.model);
    return result.selection;
  }
  // Removes every panel holding a selected face, with its twin panel.
  unlink(faces: readonly string[]) {
    const next = unlink(this.#model, faces);
    this.#commit("unlink faces", next);
  }
}
