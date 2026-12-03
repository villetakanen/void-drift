---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T19:39:13Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-30T11:18:08Z"
---

# Selection

## Context

Ship designers work on one model through several tools in [ShipCAD](../spec.md), and whatever they select in one tool must be selected in all of them.

## Blueprint

ShipCAD has one selection. The stage, tool rail, Tool options and any later workbench surface read it and change it through the same operations, so a change made from one surface is the selection for all.

This spec defines the selection: its rules, the library that implements them and the application state that holds the live selection. The [Editor](../editor/spec.md) and its mode specs decide which actions call which operation and what the designer edits and inspects once something is selected. The editor sets the [active editing layer](../editor/spec.md#active-editing-layer) under the [Layer selection rules](../editor/mesh-selection/spec.md#blueprint), separately from the remembered selections. [Selection tools](tools/spec.md) decide when a mode is activated.

| Selection tool | Selection kind | Selectable elements |
| --- | --- | --- |
| Select Node | Node | Vertices of the active mesh, including its shoulders and spine vertex if present. |
| Select Surface | Surface | Triangular faces of the active mesh. A face linked into a [panel](../editor/body-shaping/panels/spec.md) stays its own element; a panel is not an element or a kind. [Surface selection](../editor/surface-selection/spec.md) selects a panel by passing all its faces to an operation. |
| Select Layer | Mesh | Whole [layers](../editor/mesh-selection/spec.md): meshes and placed production cockpits. |
| [Color](../editor/color/spec.md#select-meshes) | Mesh | Mesh layers only, using the same whole-layer selection as Select Layer. |

| Term | Rule |
| --- | --- |
| Selection | For each kind, a set of references to elements of that kind. It may be empty or hold any number of elements, each at most once, in the order they joined it. |
| Current selection | The selection of the active mode's kind. Only it is shown and reported. Selection gestures operate on that kind. Returning to a mode restores what it remembers, subject to Validity, the layer-change reset and Color's mesh-only entry rule. |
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
| Reset for a layer change | Clears the node and surface selections and any node or surface hover candidate, regardless of the active mode. The whole-layer selection and any layer hover candidate stay. |

### Architecture

Selection is built from two blocks. The library decides what a selection is and how it changes; the application state holds the one that is live.

```mermaid
flowchart LR
    Surfaces["Workbench surfaces · stage, tool rail, Tool options"]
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
    Surfaces -->|CAD point, mode and active layer| Hit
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
- Hit-testing turns a CAD point, a mode, the active layer and any tool-specific eligibility restriction into a reference to an eligible element of that mode's kind, or nothing. Surfaces ask it; they do not decide what was hit.
- Facts about a selected element, such as its mirror pair or its panel, are computed from its reference and the model. They are not stored in the selection state.

#### Application state

Lives in `packages/ship-cad/src/editor/` as part of the Svelte editor.

- The editor holds ShipCAD's one live selection as reactive Svelte 5 Runes state. The current selection state value lives nowhere else.
- It changes only when a library operation is applied to that value. It adds no selection rule of its own, and no surface writes to it any other way.
- The editor offers it to every workbench surface. Each reads the current selection and hover candidate reactively and calls the operations; a surface holds no copy of either.
- It keeps the live selection valid by applying the library's Validity rule whenever the model changes. When the active layer changes, it applies the reset operation.
- It stays out of exported files, per Portability under Constraints.

A reference names an element's kind and its stable identity within the model, as [Model](../model/spec.md#constraints) defines them. Selection refers to the model by identity and is not part of it.

The selection state records which mode is active; the tool that owns the modes decides when one is activated.

### Constraints

| Boundary | Rule |
| --- | --- |
| One selection | Two workbench surfaces never show or act on different selections. |
| One kind | A selection never mixes kinds. An element of another kind cannot enter the current selection. |
| Tool adoption | Every kind supports several elements under every operation. Whether a tool lets the designer select more than one, and how, is that tool's spec. |
| Mirroring | A mirrored element and its twin are separate elements. Selecting one does not select the other. |
| Validity | When the model changes, a reference whose element no longer exists drops out of every kind's selection and the hover candidate. References to surviving elements stay, whatever else about those elements changed. Linking and unlinking faces removes no element, so neither drops a reference. |
| Hover lifetime | The hover candidate stays until a tool clears or replaces it or the mode changes. Changing the active layer clears only geometry hover. |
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
    Given Select Layer is active with the primary mesh selected
    When one workbench surface removes the mesh from the selection
    Then every workbench surface shows no selected mesh or cockpit
    When a different surface replaces the selection with the mesh
    Then every workbench surface, including the first, shows the mesh as selected

  Scenario: Hover without selecting
    Given Select Surface is active with one face selected
    When a tool sets a different face as the hover candidate
    Then that face is shown as the hover candidate and the selected face stays selected
    When the tool clears the hover candidate
    Then there is no hover candidate and the selection is unchanged

  Scenario: Keep the selection while the mesh changes shape
    Given Select Surface is active with a starboard face selected
    When the shoulder half-width or a node's Z height changes
    Then the same face stays selected and its shading on the stage follows the new geometry

  Scenario: Keep the selection when faces are linked and unlinked
    Given Select Surface is active with two faces selected and a third as the hover candidate
    When the two selected faces are linked into a panel
    Then the same two faces are selected and the third is still the hover candidate
    When the panel is unlinked
    Then the same two faces are selected

  Scenario: Drop a reference to a removed element
    Given two faces are selected and one of them is the hover candidate
    When a model change removes that face
    Then only the other face remains selected and there is no hover candidate

  Scenario: Export without the selection
    Given several faces are selected
    When the SVG master and the Markdown integration brief are exported
    Then neither file carries the selection or the hover candidate
```
