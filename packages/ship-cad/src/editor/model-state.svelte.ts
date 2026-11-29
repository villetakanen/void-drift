import {
  buildModel,
  clampShoulderWidth,
  clampSpineHeight,
  DEFAULT_HEIGHT,
  DEFAULT_SHOULDER_WIDTH,
} from "../lib/body";
import type { Model } from "../lib/model-schema";

// Owns the two editable body dimensions and the model derived from them, so a
// model change has one place where it is committed. Each setter clamps, commits
// and then calls `onChange` in the same mutation; the editor passes the
// selection's `revalidate`. It holds the body's two editable dimensions and
// derives the model from them.
export class ShipCadModelState {
  #ridgeHeight = $state(DEFAULT_HEIGHT);
  #shoulderWidth = $state(DEFAULT_SHOULDER_WIDTH);
  readonly #onChange: () => void;
  readonly #model = $derived(
    buildModel(this.#ridgeHeight, this.#shoulderWidth),
  );

  constructor(onChange: () => void) {
    this.#onChange = onChange;
  }

  get ridgeHeight(): number {
    return this.#ridgeHeight;
  }
  get shoulderWidth(): number {
    return this.#shoulderWidth;
  }
  get model(): Model {
    return this.#model;
  }

  setRidgeHeight(height: number) {
    this.#ridgeHeight = clampSpineHeight(height);
    this.#onChange();
  }
  setShoulderWidth(width: number) {
    this.#shoulderWidth = clampShoulderWidth(width);
    this.#onChange();
  }
}
