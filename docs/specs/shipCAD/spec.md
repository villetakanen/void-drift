---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-13T06:39:25Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-13T07:16:39Z"
---

# ShipCAD

## Context

Void Drift ship designers need to author low-poly models of ship bodies, judge them at game scale, and hand off the artwork without changing the game from the editor.

## Blueprint

ShipCAD is a sibling app to the [Game Dev Lab](../lab/spec.md). It authors, inspects and hands off ship body artwork; it does not design standalone parts, fit loadouts or tune flight. It uses model, ship body, mesh and layer as [Model](model/spec.md) defines them. See Model also for the document's parts and identities, the [File format](model/file-format/spec.md) for its saved shape, [Editor](editor/spec.md) for the stage and editing workflows, including [Add Face](editor/add-face/spec.md), [Remove Face](editor/remove-face/spec.md) and [Split Edge](editor/split-edge/spec.md) for building and cutting triangles, [Light](editor/light/spec.md) for shading meshes, and [View](editor/view/spec.md) for zooming and panning the stage, [Previews](previews/spec.md) for judging the current ship at game scale, and [Selection](selection/spec.md) for how nodes, surfaces and whole layers are selected, with its [Selection tools](selection/tools/spec.md) for choosing among them.

[Designs](designs/spec.md) owns the local design library, autosave and switching the live model. The [Workbench side sheets](workbench/side-sheets/spec.md) spec defines the right dock’s composition.

### Architecture

```mermaid
flowchart LR
    subgraph ShipCAD["packages/ship-cad"]
        Route["Astro integration · /lab/ship-cad"] -->|mounts| Editor["Svelte editor entry point"]
        Editor --> CAD["Plain TypeScript CAD logic"]
    end
    Shell["apps/web · Astro shell"] -->|lists the integration| Route
    Editor -->|composes shared UI| DS["Design system"]
    Editor <-->|saves and restores designs| Local["Browser localStorage"]
    CAD -->|reads cockpit entries and footprints| Catalog["Production cockpit catalog"]
    CAD -->|imports shared standalone SVG masters| Core["Core ship artwork"]
    CAD -->|reads flight scale, Practice sky and fleet references| Mode["@void-drift/mode-a"]
    CAD -->|exports| SVG["Self-contained SVG master"]
```

| Part | Location | Responsibility |
| --- | --- | --- |
| Astro shell | `apps/web/astro.config.mjs` | Lists the ShipCAD integration and builds the site. Holds no ShipCAD page, component or logic. |
| Route | `packages/ship-cad/src/route/` | An Astro integration that injects `/lab/ship-cad`, and the page that mounts the browser editor. The `/lab/` prefix is shared by sibling apps; ShipCAD does not use the Game Dev Lab layout or the game shell. |
| Svelte editor | `packages/ship-cad/src/editor/` | Owns editing, design switching and model autosave. |
| CAD logic | `packages/ship-cad/src/lib/` | Owns model geometry, artwork colormaps, selection rules and hit-testing, validation and file export. Does not import Svelte or Astro. |
| Workbench UI | `packages/ship-cad/src/ui/` | May hold domain-free primitives built strictly with Svelte 5 Runes and `@void-drift/design-system` CSS tokens, with no ShipCAD domain imports, so they can be promoted cleanly to `@void-drift/design-system`. |
| [Design system](../design-system/spec.md) | Shared UI boundary, independent of the game engine and Astro host | Provides the tokens, surfaces and controls ShipCAD composes. |
| Mode A | `packages/mode-a` | Supplies flight scale, Practice sky and production fleet references. Defines its roster using [Core ship definitions](../core/ships/spec.md#architecture). |

`apps/web` declares `@void-drift/ship-cad` as a `workspace:*` dependency and adds the package's integration to its Astro configuration. The route, the editor and the CAD logic live in that one pnpm workspace package. ShipCAD has no separate deployment.

For shared Core [cockpit artwork](../design-system/cockpits/spec.md#architecture),
ShipCAD uses the same standalone SVG master as `/lab/ds/game-art/cockpits` and places it
as a cockpit stamp.

### Constraints

| Boundary | Rule |
| --- | --- |
| Opening selection | Select Node opens active with nothing selected: no node, surface, mesh, cockpit or circle, whether the model is seeded or restored. This is independent of the Editor's [opening layer](editor/spec.md#active-editing-layer). [Selection](selection/spec.md) defines the modes and the selection kept for each kind. |
| Portability | ShipCAD's only handoff export is the self-contained [SVG master](export/spec.md), which embeds the complete canonical model. |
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
    And below it a full-viewport docked workbench frames an edge-to-edge bow-up editing stage between a hairline-docked left tool rail and the right tray
    And the previews overlay the editing stage
    And every tool on the rail performs real work
    And there is no page-level prose heading, explanatory paragraph or Lab navigation tray
    And the workbench has no fake menu bar or nonfunctional placeholder tool icons

  Scenario: Open with nothing selected
    Given this browser has no saved ShipCAD designs or legacy autosave for this origin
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
    When I add a cockpit and choose Aegis/Advance Mk.2 in the Cockpit control
    Then the stage shows that cockpit artwork in the cockpit's layer at its fixed production size and bow-up orientation
    And I can move or remove the cockpit but cannot scale or rotate it

  Scenario: Inspect the model beside the fleet
    Given I am editing a model
    When I change its geometry
    Then I can compare the model with production fleet silhouettes at matching scale

  Scenario: Open a saved design with no nodes
    Given the only saved design has one empty mesh and no nodes
    And I was using Select Surface before closing ShipCAD
    When I reopen ShipCAD in the same browser at the same origin
    Then that mesh is still empty and Select Node is active with nothing selected

  Scenario: Hand off without publishing
    Given my model is ready for review
    When I activate Download SVG
    Then I get one standalone SVG with the artwork and its embedded model for reviewed source integration
    And exporting does not change the game or register a playable ship
```
