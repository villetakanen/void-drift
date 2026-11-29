---
generated:
  by: claude-code/claude-fable-5-2
  at: "2026-11-29T14:12:08Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-29T14:20:50Z"
---

# Selection

## Context

Ship designers work on one model through several tools in [ShipCAD](../spec.md), and whatever they select in one tool must be selected in all of them.

## Blueprint

ShipCAD has one selection. The stage, tool rail, inspector, Layers, status bar and any later workbench surface read it and change it through the same operations, so a change made from one surface is the selection for all.

This spec defines the selection: its rules, the library that implements them and the application state that holds the live selection. A tool's spec, today [Body authoring](../body-authoring/spec.md), decides which of the designer's actions call which operation and what the tool edits and inspects once something is selected. [Selection tools](tools/spec.md) decide when a mode is activated.

| Selection mode | Kind | Selectable elements |
| --- | --- | --- |
| Select Node | Node | The model's vertices, including the shoulders and the spine vertex. |
| Select Surface | Surface | Triangular faces of the model. |
| Select Object | Object | Whole things in the workspace: bodies and a placed production cockpit. |

| Term | Rule |
| --- | --- |
| Selection | For each kind, a set of references to elements of that kind. It may be empty or hold any number of elements, each at most once. |
| Current selection | The selection of the active mode's kind. Only it is shown, reported and changed. The other two are remembered unchanged, so returning to a mode restores what was selected there. |
| Hover candidate | At most one element of the active kind that a tool has marked as its candidate. It is separate from the selection: setting or clearing it never changes what is selected, and no operation requires it. |

| Operation | Effect on the current selection |
| --- | --- |
| Replace | It becomes exactly the given elements. |
| Add | The given elements join it. |
| Remove | The given elements leave it. |
| Toggle | Each given element leaves it if selected and joins it otherwise. |
| Clear | It becomes empty; the mode does not change. |
| Set or clear hover | Changes only the hover candidate. |
| Set mode | The given mode becomes active, so the current selection is the one remembered for its kind. No kind's selection changes. |

### Architecture

Selection is built from two blocks. The library decides what a selection is and how it changes; the application state holds the one that is live.

```mermaid
flowchart LR
    Surfaces["Workbench surfaces · stage, tool rail, inspector, Layers, status bar"]
    subgraph State["Application state · packages/ship-cad/src/editor/"]
        Live["The one live selection state"]
    end
    subgraph Library["Selection library · packages/ship-cad/src/lib/"]
        Ops["Schemas, operations and rules"]
        Hit["Hit-testing and derived facts"]
    end
    Doc["Model"]
    Surfaces -->|call operations| Live
    Live -->|current selection and hover candidate| Surfaces
    Live -->|state in, next state out| Ops
    Surfaces -->|CAD point and mode| Hit
    Hit -->|element reference or nothing| Surfaces
    Doc -->|model changes| Live
    Ops -->|resolves references| Doc
    Hit -->|reads| Doc
```

#### Selection library

Lives in `packages/ship-cad/src/lib/` as part of ShipCAD's [CAD logic](../spec.md#architecture).

- It is plain TypeScript: it imports no Svelte or Astro and touches no DOM.
- Zod schemas define the element reference and the selection state: the active mode, a selection per kind and the hover candidate.
- Selection state is a plain value. Each operation takes a state and returns the next state. The library holds no state of its own and does not know which tool or surface called an operation or why.
- It alone applies the selection rules: one kind at a time, a remembered selection per kind, and the Hover lifetime and Validity rules under Constraints. Validity is applied to a state and the model it must resolve against.
- Hit-testing turns a CAD point and a mode into a reference to an element of that mode's kind, or nothing. Surfaces ask it; they do not decide what was hit.
- Facts about a selected element, such as its mirror pair, are computed from its reference and the model. They are not stored in the selection state.

#### Application state

Lives in `packages/ship-cad/src/editor/` as part of the Svelte editor.

- The editor holds ShipCAD's one live selection as reactive Svelte 5 Runes state. The current selection state value lives nowhere else.
- It changes only when a library operation is applied to that value. It adds no selection rule of its own, and no surface writes to it any other way.
- The editor offers it to every workbench surface. Each reads the current selection and hover candidate reactively and calls the operations; a surface holds no copy of either.
- It keeps the live selection valid by applying the library's Validity rule whenever the model changes.
- It stays out of exported files, per Portability under Constraints.

Working hypothesis, for the definition of the model to confirm or replace: a reference names an element's kind and a stable identity within the model. The identity stays with the element when it moves, reshapes or changes position in a list, and is never an array index or draw order. No complete definition of the model exists yet; this spec fixes only that selection refers to the model by identity and is not part of it.

The selection state records which mode is active; the tool that owns the modes decides when one is activated.

### Constraints

| Boundary | Rule |
| --- | --- |
| One selection | Two workbench surfaces never show or act on different selections. |
| One kind | A selection never mixes kinds. An element of another kind cannot enter the current selection. |
| Tool adoption | Every kind supports several elements under every operation. Whether a tool lets the designer select more than one, and how, is that tool's spec. |
| Mirroring | A mirrored element and its twin are separate elements. Selecting one does not select the other. |
| Validity | When the model changes, a reference whose element no longer exists drops out of every kind's selection and the hover candidate. References to surviving elements stay, whatever else about those elements changed. |
| Hover lifetime | The hover candidate stays until a tool clears or replaces it, and clears when the mode changes. |
| Portability | Selection and the hover candidate are not saved in the SVG master or the Markdown integration brief. |
| Presentation | A surface that shows both draws the hover candidate distinctly from selected elements. Scale previews show neither. |

## Scenarios

```gherkin
Feature: Selection

  Scenario: Select several elements of one kind
    Given Select Surface is active with one port face selected
    When a tool adds two more port faces to the selection
    Then every workbench surface that shows the selection shows the same three faces
    And their starboard mirror twins are not selected

  Scenario: Toggle and remove selected elements
    Given Select Node is active with seven nodes selected
    When a tool toggles one selected node and removes another
    Then five nodes remain selected
    When a tool toggles the first node again
    Then six nodes are selected

  Scenario: Replace the selection
    Given Select Surface is active with three faces selected
    When a tool replaces the selection with a different face
    Then that face alone is selected

  Scenario: Clear the selection
    Given Select Surface is active with three faces selected
    When a tool clears the selection
    Then no face is selected and Select Surface remains active

  Scenario: Return to a mode
    Given Select Node is active with three nodes selected and a hover candidate
    When Select Surface becomes active and a tool replaces the selection with two faces
    Then only the two faces are shown and reported as selected
    And there is no hover candidate
    When Select Node becomes active again
    Then the same three nodes are the selection and no face is shown as selected

  Scenario: See a change made from one surface on all others
    Given Select Object is active with the primary body selected
    When one workbench surface removes the body from the selection
    Then every workbench surface shows no selected object
    When a different surface replaces the selection with the body
    Then every workbench surface, including the first, shows the body as selected

  Scenario: Hover without selecting
    Given Select Surface is active with one face selected
    When a tool sets a different face as the hover candidate
    Then that face is shown as the hover candidate and the selected face stays selected
    When the tool clears the hover candidate
    Then there is no hover candidate and the selection is unchanged

  Scenario: Keep the selection while the body changes shape
    Given Select Surface is active with a starboard face selected
    When the shoulder half-width or the spine height changes
    Then the same face stays selected and its reported shading follows the new geometry

  Scenario: Drop a reference to a removed element
    Given two faces are selected and one of them is the hover candidate
    When a model change removes that face
    Then only the other face remains selected and there is no hover candidate

  Scenario: Export without the selection
    Given several faces are selected
    When the SVG master is exported and imported into a fresh ShipCAD workspace
    Then the restored model carries no selection from the exporting editor
```
