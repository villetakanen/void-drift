---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T08:39:18Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-29T14:20:50Z"
---

# ShipCAD

## Context

Void Drift ship designers need to author low-poly models of ship bodies, judge them at game scale, and hand off the artwork without changing the game from the editor.

## Blueprint

ShipCAD is a sibling app to the [Game Dev Lab](../lab/spec.md). It authors, inspects and hands off ship body artwork; it does not design standalone parts, fit loadouts or tune flight. It uses model, ship body, mesh and layer as [Model](model/spec.md) defines them. See Model also for the parts, identities and saved shape of the document being authored, [Editor](editor/spec.md) for the stage and editing workflows, including [Add Face](editor/add-face/spec.md), [Remove Face](editor/remove-face/spec.md) and [Split Edge](editor/split-edge/spec.md) for building and cutting triangles, and [View](editor/view/spec.md) for zooming and panning the stage, [Previews](previews/spec.md) for judging the current ship at game scale, and [Selection](selection/spec.md) for how nodes, surfaces and whole layers are selected, with its [Selection tools](selection/tools/spec.md) for choosing among them.

### Architecture

```mermaid
flowchart LR
    subgraph ShipCAD["packages/ship-cad"]
        Route["Astro integration · /lab/ship-cad"] -->|mounts| Editor["Svelte editor entry point"]
        Editor --> CAD["Plain TypeScript CAD logic"]
    end
    Shell["apps/web · Astro shell"] -->|lists the integration| Route
    Editor -->|composes shared UI| DS["Design system"]
    Editor <-->|saves and restores the model draft| Local["Browser localStorage"]
    CAD -->|reads cockpit masters and footprints| Catalog["@void-drift/design-system/cockpits"]
    CAD -->|reads flight scale, Practice sky and fleet references| Mode["@void-drift/mode-a"]
    CAD -->|exports| SVG["Self-contained SVG master"]
    CAD -->|exports| Brief["Markdown integration brief"]
```

| Part | Location | Responsibility |
| --- | --- | --- |
| Astro shell | `apps/web/astro.config.mjs` | Lists the ShipCAD integration and builds the site. Holds no ShipCAD page, component or logic. |
| Route | `packages/ship-cad/src/route/` | An Astro integration that injects `/lab/ship-cad`, and the page that mounts the browser editor. The `/lab/` prefix is shared by sibling apps; ShipCAD does not use the Game Dev Lab layout or the game shell. |
| Svelte editor | `packages/ship-cad/src/editor/` | Owns editing and model autosave. |
| CAD logic | `packages/ship-cad/src/lib/` | Owns model geometry, artwork colormaps, selection rules and hit-testing, validation and file export. Does not import Svelte or Astro. |
| Workbench UI | `packages/ship-cad/src/ui/` | May hold domain-free primitives built strictly with Svelte 5 Runes and `@void-drift/design-system` CSS tokens, with no ShipCAD domain imports, so they can be promoted cleanly to `@void-drift/design-system`. |
| [Design system](../design-system/spec.md) | Shared UI boundary, independent of the game engine and Astro host | Owns the tokens, surfaces and controls ShipCAD composes, and supplies the three approved bow-up [cockpit masters and footprints](../design-system/cockpits/spec.md) from `@void-drift/design-system/cockpits`. |
| Game library | `packages/mode-a` | Supplies flight scale, Practice sky and production fleet references. Owns any ship later integrated into the game. |

`apps/web` declares `@void-drift/ship-cad` as a `workspace:*` dependency and adds the package's integration to its Astro configuration. The route, the editor and the CAD logic live in that one pnpm workspace package. ShipCAD has no separate deployment.

### Constraints

| Boundary | Rule |
| --- | --- |
| Draft scope | ShipCAD keeps one active [model](model/spec.md) draft in `localStorage` for this origin in the same browser. The draft contains only the model, not the [active editing layer](editor/spec.md#active-editing-layer), selection, tool state or [Backdrop](editor/backdrop/spec.md#constraints). Autosave has no accounts, draft management or cross-tab merging. |
| Autosave | ShipCAD saves accepted model changes automatically, including the first accepted edit after a rejected draft is discarded. |
| Opening model | ShipCAD restores a valid draft exactly, including valid empty meshes, adding only the [default names](model/spec.md#architecture) Model gives parts saved without one. It removes a readable stored draft that fails JSON parsing, the [model schema or Model's validity rules](model/spec.md#architecture). If no draft can be restored, ShipCAD opens the [seeded model](editor/body-shaping/spec.md) without saving it. |
| Storage failure | A failed read does not establish that a draft is invalid and does not trigger removal. If reading, removing or writing the draft fails, the designer can keep editing and ShipCAD tells them their changes are not being saved. |
| Opening selection | Select Node opens active with nothing selected: no node, surface, mesh or cockpit, whether the model is seeded or restored. This is independent of the Editor's [opening layer](editor/spec.md#active-editing-layer). [Selection](selection/spec.md) defines the modes and the selection kept for each kind. |
| Portability | The SVG master is export only and carries the rendered artwork, readable in a standalone SVG viewer. |
| Runtime isolation | Game routes and packages do not import ShipCAD code or colormap tables, and player-facing bundles do not ship either. Game integration is a reviewed source change, not a runtime import. |
| Shell boundary | `apps/web` holds no ShipCAD source file; removing the integration entry and the dependency removes ShipCAD from the site. |
| Developer-tool support | ShipCAD follows the [developer-facing application guidance](../../DESIGN.md#developer-facing-applications). |
| UI dependencies | ShipCAD does not import from `apps/web`. Compose the [Page header](../design-system/page-header/spec.md), [Toolbar controls](../design-system/toolbar/spec.md), [Side sheet](../design-system/side-sheet/spec.md) and other Design System primitives through a shared UI boundary; do not copy them into ShipCAD or add Design System code to `packages/core`. |

## Scenarios

```gherkin
Feature: ShipCAD

  Scenario: Open the authoring workspace
    Given a viewport at the Factory minimum width
    When I open /lab/ship-cad
    Then the shared Page header spans the workspace with plain ShipCAD identity
    And below it a full-viewport docked workbench frames an edge-to-edge bow-up editing stage between a hairline-docked left tool rail and a right Tool options side sheet
    And the previews overlay the editing stage
    And every tool on the rail performs real work
    And there is no page-level prose heading, explanatory paragraph or Lab navigation tray
    And the workbench has no fake menu bar or nonfunctional placeholder tool icons

  Scenario: Open with nothing selected
    Given this browser has no ShipCAD draft for this origin
    When I open /lab/ship-cad
    Then the seeded model opens with Select Node active and no node selected
    When I activate Select Surface and then Select Layer
    Then no face and no layer is selected

  Scenario: Author a model from a sketch
    Given I have a reference sketch behind the bow-up grid
    When I edit a model made of layered triangular meshes
    Then I can mirror individual meshes across the centreline
    And ShipCAD shades their faces automatically rather than asking me to paint each face
    And the sketch is visible for tracing but is not part of the model

  Scenario: Author with a production cockpit
    Given I am editing a layered model in Select Layer
    When I add a cockpit and choose LHI as its manufacturer
    Then the stage shows the Design System LHI master in the cockpit's layer at its fixed production size and bow-up orientation
    And I can move or remove the cockpit but cannot scale or rotate it

  Scenario: Inspect the model beside the fleet
    Given I am editing a model
    When I change its geometry
    Then I can compare the model with production fleet silhouettes at matching scale

  Scenario: Resume work in the same browser
    Given I am using Select Surface and have made a model edit that ShipCAD accepts
    When I reopen ShipCAD in the same browser at the same origin
    Then the edited model opens without any manual save or load
    And Select Node is active with nothing selected

  Scenario: Open a valid draft with no nodes
    Given the saved model has one empty mesh and no nodes
    When I reopen ShipCAD
    Then that mesh is still empty and Select Node is active with nothing selected

  Scenario: Open with a rejected draft
    Given storage is accessible and the saved draft contains a face that refers to a missing node
    When I open ShipCAD
    Then the seeded model opens and no draft remains in storage
    When I make an accepted model edit
    Then ShipCAD saves the edited model as the new draft

  Scenario Outline: Keep editing when storage fails on opening
    Given <storage failure>
    When I open ShipCAD
    Then the seeded model opens and I can edit it
    And ShipCAD tells me my changes are not being saved

    Examples:
      | storage failure |
      | the browser refuses to read the draft |
      | ShipCAD reads an invalid draft but the browser refuses to remove it |

  Scenario: Keep editing when a save fails
    Given the browser refuses to write the draft
    When I make a valid model edit
    Then the model changes in the editor and ShipCAD tells me my changes are not being saved

  Scenario: Hand off without publishing
    Given my model is ready for review
    When I export its SVG master and Markdown integration brief from the same draft
    Then both describe the same model for reviewed source integration
    And the SVG master shows the artwork in a standalone SVG viewer
    And exporting does not change the game or register a playable ship
```
