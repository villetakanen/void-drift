import { createContext } from "svelte";
import type { Model } from "../lib/model-schema";
import {
  addToSelection,
  clearHover,
  clearSelection,
  currentSelection,
  dropUnresolved,
  isHover,
  isSelected,
  removeFromSelection,
  replaceSelection,
  selectionOf,
  setHover,
  setMode,
  toggleSelection,
} from "../lib/selection";
import { modelResolver } from "../lib/selection-model";
import type {
  ElementKind,
  ElementRef,
  SelectionMode,
  SelectionState,
} from "../lib/selection-schema";

// ShipCAD's one live selection, as reactive state. The value is only ever
// replaced by the result of a library operation; this class adds no rule.
//
// Validity is committed, not computed on read. The one stored value is the
// valid one: every operation commits `dropUnresolved` of its result against the
// current model, and whatever commits a model change calls `revalidate()` in the
// same mutation. A reference to an element that is gone is dropped for good, so
// an element restored later under the same id is not selected again.
export class ShipCadSelection {
  // Replaced whole on every change, so no deep proxy.
  #state = $state.raw<SelectionState>() as SelectionState;
  readonly #model: () => Model;

  constructor(
    model: () => Model,
    initial: SelectionState,
    private readonly onModeSet?: () => void,
  ) {
    this.#model = model;
    this.#state = dropUnresolved(initial, modelResolver(model()));
  }

  #commit(next: SelectionState) {
    const valid = dropUnresolved(next, modelResolver(this.#model()));
    if (valid !== this.#state) this.#state = valid;
  }

  #apply(operation: (state: SelectionState) => SelectionState) {
    this.#commit(operation(this.#state));
  }

  // Commits the validity rule against the current model; the model's owner calls
  // it when it commits a model change.
  revalidate() {
    this.#commit(this.#state);
  }

  // Reads.
  get state(): SelectionState {
    return this.#state;
  }
  get mode(): SelectionMode {
    return this.#state.mode;
  }
  get current(): ElementRef[] {
    return currentSelection(this.#state);
  }
  of(kind: ElementKind): ElementRef[] {
    return selectionOf(this.#state, kind);
  }
  get hover(): ElementRef | null {
    return this.#state.hover;
  }
  isSelected(element: ElementRef): boolean {
    return isSelected(this.#state, element);
  }
  isHover(element: ElementRef): boolean {
    return isHover(this.#state, element);
  }

  // Operations.
  replace(elements: readonly ElementRef[]) {
    this.#apply((state) => replaceSelection(state, elements));
  }
  add(elements: readonly ElementRef[]) {
    this.#apply((state) => addToSelection(state, elements));
  }
  remove(elements: readonly ElementRef[]) {
    this.#apply((state) => removeFromSelection(state, elements));
  }
  toggle(elements: readonly ElementRef[]) {
    this.#apply((state) => toggleSelection(state, elements));
  }
  clear() {
    this.#apply(clearSelection);
  }
  clearGeometry() {
    this.#apply((state) => ({
      ...state,
      selections: { ...state.selections, node: [], surface: [] },
      hover: state.hover?.kind === "mesh" ? state.hover : null,
    }));
  }
  setHover(element: ElementRef) {
    this.#apply((state) => setHover(state, element));
  }
  clearHover() {
    this.#apply(clearHover);
  }
  setMode(mode: SelectionMode) {
    this.onModeSet?.();
    this.#apply((state) => setMode(state, mode));
  }
}

// The editor creates one instance and offers it to workbench surfaces.
export const [getSelection, setSelection] = createContext<ShipCadSelection>();
