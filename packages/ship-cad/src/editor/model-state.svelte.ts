import { buildModel, PRIMARY_BODY_ID, seedPositions } from "../lib/body";
import type {
  CockpitObject,
  Model,
  NodeAxis,
  NodePositions,
} from "../lib/model-schema";
import { setNodeAxis } from "../lib/node-position";

// The node the shoulder handle edits.
export const SHOULDER_HANDLE_NODE = `${PRIMARY_BODY_ID}/starboard-shoulder`;

// Owns the body's editable parameters (every node's position) and the model
// derived from them, so a model change has one place where it is committed.
// Each setter applies the closest valid value, commits and then calls
// `onChange` in the same mutation; the editor passes the selection's
// `revalidate`.
export class ShipCadModelState {
  #positions = $state<NodePositions>(seedPositions());
  readonly #cockpits: CockpitObject[];
  readonly #onChange: () => void;
  readonly #model = $derived.by(() => {
    const body = buildModel(this.#positions);
    return { ...body, objects: [...body.objects, ...this.#cockpits] };
  });

  constructor(onChange: () => void, cockpits: CockpitObject[] = []) {
    this.#cockpits = cockpits;
    this.#onChange = onChange;
  }

  get positions(): NodePositions {
    return this.#positions;
  }
  // The shoulder pair's distance from the centreline.
  get shoulderWidth(): number {
    return Math.abs(this.#positions[SHOULDER_HANDLE_NODE].x);
  }
  get model(): Model {
    return this.#model;
  }

  // Sets one axis of each named node, and its mirror twin, to one shared value:
  // the closest valid on-step value to the request.
  setNodeAxis(ids: readonly string[], axis: NodeAxis, value: number) {
    this.#positions = setNodeAxis(
      this.#model.nodes,
      this.#positions,
      ids,
      axis,
      value,
    );
    this.#onChange();
  }
  setShoulderWidth(width: number) {
    this.setNodeAxis([SHOULDER_HANDLE_NODE], "x", width);
  }
}
