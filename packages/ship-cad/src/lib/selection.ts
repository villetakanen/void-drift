import {
  ELEMENT_KINDS,
  type ElementKind,
  type ElementRef,
  type SelectionMode,
  type SelectionState,
} from "./selection-schema";

// Pure selection operations: state in, next state out. Nothing is mutated and
// the module holds no state. An operation that changes nothing returns the
// same state object, so reactive consumers do not churn.
//
// Wrong-kind arguments: an operation given any element whose kind is not the
// active mode's kind is ignored whole and returns the state unchanged (it never
// throws and never applies the right-kind part). Stale hit results are
// therefore harmless, and a mixed selection cannot result from a partial apply.

export function createSelectionState(
  mode: SelectionMode = "node",
): SelectionState {
  return {
    mode,
    selections: { node: [], surface: [], object: [] },
    hover: null,
  };
}

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

// Unique ids of the given elements, or null when any is of the wrong kind.
function idsOfActiveKind(
  state: SelectionState,
  elements: readonly ElementRef[],
): string[] | null {
  if (elements.some((element) => element.kind !== state.mode)) return null;
  return [...new Set(elements.map((element) => element.id))];
}

function withCurrent(state: SelectionState, ids: string[]): SelectionState {
  if (sameIds(state.selections[state.mode], ids)) return state;
  return {
    ...state,
    selections: { ...state.selections, [state.mode]: ids },
  };
}

export function replaceSelection(
  state: SelectionState,
  elements: readonly ElementRef[],
): SelectionState {
  const ids = idsOfActiveKind(state, elements);
  return ids ? withCurrent(state, ids) : state;
}

export function addToSelection(
  state: SelectionState,
  elements: readonly ElementRef[],
): SelectionState {
  const ids = idsOfActiveKind(state, elements);
  if (!ids) return state;
  const current = state.selections[state.mode];
  return withCurrent(state, [
    ...current,
    ...ids.filter((id) => !current.includes(id)),
  ]);
}

export function removeFromSelection(
  state: SelectionState,
  elements: readonly ElementRef[],
): SelectionState {
  const ids = idsOfActiveKind(state, elements);
  if (!ids) return state;
  return withCurrent(
    state,
    state.selections[state.mode].filter((id) => !ids.includes(id)),
  );
}

export function toggleSelection(
  state: SelectionState,
  elements: readonly ElementRef[],
): SelectionState {
  const ids = idsOfActiveKind(state, elements);
  if (!ids) return state;
  const current = state.selections[state.mode];
  return withCurrent(state, [
    ...current.filter((id) => !ids.includes(id)),
    ...ids.filter((id) => !current.includes(id)),
  ]);
}

export function clearSelection(state: SelectionState): SelectionState {
  return withCurrent(state, []);
}

export function setHover(
  state: SelectionState,
  element: ElementRef,
): SelectionState {
  if (element.kind !== state.mode) return state;
  if (state.hover?.kind === element.kind && state.hover.id === element.id)
    return state;
  return { ...state, hover: { kind: element.kind, id: element.id } };
}

export function clearHover(state: SelectionState): SelectionState {
  return state.hover === null ? state : { ...state, hover: null };
}

// Activating the already-active mode is not a change: the hover candidate
// stays. A different mode clears it; no kind's selection changes.
export function setMode(
  state: SelectionState,
  mode: SelectionMode,
): SelectionState {
  if (mode === state.mode) return state;
  return { ...state, mode, hover: null };
}

// Drops references that no longer resolve from every kind's selection and from
// the hover candidate. Surviving references are untouched.
export function dropUnresolved(
  state: SelectionState,
  resolves: (ref: ElementRef) => boolean,
): SelectionState {
  let changed = false;
  const next = { ...state.selections };
  for (const kind of ELEMENT_KINDS) {
    const kept = state.selections[kind].filter((id) => resolves({ kind, id }));
    if (kept.length !== state.selections[kind].length) {
      next[kind] = kept;
      changed = true;
    }
  }
  const hoverGone = state.hover !== null && !resolves(state.hover);
  if (!changed && !hoverGone) return state;
  return {
    ...state,
    selections: changed ? next : state.selections,
    hover: hoverGone ? null : state.hover,
  };
}

// Read helpers.

export function selectionOf(
  state: SelectionState,
  kind: ElementKind,
): ElementRef[] {
  return state.selections[kind].map((id) => ({ kind, id }));
}

export function currentSelection(state: SelectionState): ElementRef[] {
  return selectionOf(state, state.mode);
}

// True only for the current selection; other kinds are remembered, not shown.
export function isSelected(
  state: SelectionState,
  element: ElementRef,
): boolean {
  return (
    element.kind === state.mode &&
    state.selections[state.mode].includes(element.id)
  );
}

export function isHover(state: SelectionState, element: ElementRef): boolean {
  return (
    state.hover !== null &&
    state.hover.kind === element.kind &&
    state.hover.id === element.id
  );
}
