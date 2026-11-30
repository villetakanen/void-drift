import { PRIMARY_BODY_ID, seedModel } from "../lib/body";
import type { CockpitPart, Model, NodeAxis } from "../lib/model-schema";
import { validateModel } from "../lib/model-validity";
import { setNodeAxis } from "../lib/node-position";

// The node the shoulder handle edits.
export const SHOULDER_HANDLE_NODE = `${PRIMARY_BODY_ID}/starboard-shoulder`;

// Owns the model, the one source of every node's position, so a model change
// has one place where it is committed. Each setter applies the closest valid
// value, commits and then calls `onChange` in the same mutation; the editor
// passes the selection's `revalidate`.
export class ShipCadModelState {
  // Replaced whole on every change, so no deep proxy.
  #model = $state.raw<Model>() as Model;
  readonly #onChange: () => void;

  // Cockpits are placed after the seeded mesh, so they draw over it. A model
  // that breaks the Validity rule, such as one with a repeated identity, is
  // refused.
  constructor(onChange: () => void, cockpits: CockpitPart[] = []) {
    const seed = seedModel();
    const model = { ...seed, parts: [...seed.parts, ...cockpits] };
    const { issues } = validateModel(model);
    if (issues.length) throw new Error(`Invalid model: ${issues.join("; ")}`);
    this.#model = model;
    this.#onChange = onChange;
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
  // the closest valid on-step value to the request.
  setNodeAxis(ids: readonly string[], axis: NodeAxis, value: number) {
    this.#model = setNodeAxis(this.#model, ids, axis, value);
    this.#onChange();
  }
  setShoulderWidth(width: number) {
    this.setNodeAxis([SHOULDER_HANDLE_NODE], "x", width);
  }
}
