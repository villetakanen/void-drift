---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-11-29T15:10:06Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-29T14:20:50Z"
---

# ShipCAD

## Context

Void Drift ship designers need to author low-poly models of ship bodies, judge them at game scale, and hand off the artwork without changing the game from the editor.

## Blueprint

ShipCAD is a sibling app to the [Game Dev Lab](../lab/spec.md). It authors, inspects and hands off ship body artwork; it does not design standalone parts, fit loadouts or tune flight. It uses model and body as the [ship terms](../../architecture.md#ship-terms) define them. See [Body authoring](body-authoring/spec.md) for the first editable ridge, [Previews](previews/spec.md) for judging the current ship at game scale, and [Selection](selection/spec.md) for how nodes, surfaces and objects are selected, with its [Selection tools](selection/tools/spec.md) for choosing among them.

### Architecture

```mermaid
flowchart LR
    subgraph ShipCAD["packages/ship-cad"]
        Route["Astro integration · /lab/ship-cad"] -->|mounts| Editor["Svelte editor entry point"]
        Editor --> CAD["Plain TypeScript CAD logic"]
    end
    Shell["apps/web · Astro shell"] -->|lists the integration| Route
    Editor -->|composes shared UI| DS["Design system"]
    Editor <-->|saves and restores workspace| Local["Browser-local storage"]
    CAD -->|reads production references| Mode["@void-drift/mode-a"]
    CAD <-->|exports and imports| SVG["Self-contained SVG master"]
    CAD -->|exports| Brief["Markdown integration brief"]
```

| Part | Location | Responsibility |
| --- | --- | --- |
| Astro shell | `apps/web/astro.config.mjs` | Lists the ShipCAD integration and builds the site. Holds no ShipCAD page, component or logic. |
| Route | `packages/ship-cad/src/route/` | An Astro integration that injects `/lab/ship-cad`, and the page that mounts the browser editor. The `/lab/` prefix is shared by sibling apps; ShipCAD does not use the Game Dev Lab layout or the game shell. |
| Svelte editor | `packages/ship-cad/src/editor/` | Owns editing and browser-local workspace state. |
| CAD logic | `packages/ship-cad/src/lib/` | Owns model geometry, artwork colormaps, selection rules and hit-testing, validation and file exchange. Does not import Svelte or Astro. |
| Workbench UI | `packages/ship-cad/src/ui/` | May hold domain-free primitives built strictly with Svelte 5 Runes and `@void-drift/design-system` CSS tokens, with no ShipCAD domain imports, so they can be promoted cleanly to `@void-drift/design-system`. |
| [Design system](../factory/design-system/spec.md) | Shared UI boundary, independent of the game engine and Astro host | Owns the tokens, surfaces and controls ShipCAD composes. |
| Game library | `packages/mode-a` | Owns production fleet art, cockpit references, flight scale and any ship later integrated into the game. |

`apps/web` declares `@void-drift/ship-cad` as a `workspace:*` dependency and adds the package's integration to its Astro configuration. The route, the editor and the CAD logic live in that one pnpm workspace package. ShipCAD has no separate deployment.

### Constraints

| Boundary | Rule |
| --- | --- |
| Opening selection | A workspace opens with Select Node active and the model's first node selected. First means first in the model's stable node order; in the seeded body that is the nose. No surface and no object is selected. [Selection](selection/spec.md) defines the modes and the selection kept for each kind. |
| SVG import | Restore the model only from supported metadata validated with Zod. Redraw from that state; never mount imported SVG markup in the editor. |
| Portability | The SVG master carries the editable model and its rendered artwork. The reference sketch and its calibration stay in the local workspace. |
| Runtime isolation | Game routes and packages do not import ShipCAD code or colormap tables, and player-facing bundles do not ship either. Game integration is a reviewed source change, not a runtime import. |
| Shell boundary | `apps/web` holds no ShipCAD source file; removing the integration entry and the dependency removes ShipCAD from the site. |
| Developer-tool support | ShipCAD follows the [Factory input and viewport policy](../factory/spec.md#developer-tool-input-and-viewport-support). |
| UI dependencies | ShipCAD does not import from `apps/web`. Compose the [Page header](../factory/design-system/page-header/spec.md), [Toolbar controls](../factory/design-system/toolbar/spec.md) and other Design System primitives through a shared UI boundary; do not copy them into ShipCAD or add Design System code to `packages/core`. |

## Scenarios

```gherkin
Feature: ShipCAD

  Scenario: Open the authoring workspace
    Given a viewport at the Factory minimum width
    When I open /lab/ship-cad
    Then the shared Page header spans the workspace with plain ShipCAD identity
    And below it a full-viewport docked workbench frames an edge-to-edge bow-up editing stage between a hairline-docked left tool rail and right inspector for body controls
    And the previews overlay the editing stage
    And a single-line status bar runs along the bottom of the workbench
    And every tool on the rail performs real work
    And there is no page-level prose heading, explanatory paragraph or Lab navigation tray
    And the workbench has no fake menu bar or nonfunctional placeholder tool icons

  Scenario: Open with the first node selected
    Given the seeded model
    When I open /lab/ship-cad
    Then Select Node is active and the nose, the model's first node, alone is selected
    When I activate Select Surface and then Select Object
    Then no face and no object is selected

  Scenario: Author a model from a sketch
    Given I have a reference sketch behind the bow-up grid
    When I edit a model made of layered triangular objects
    Then I can mirror individual objects across the centreline
    And ShipCAD shades their faces automatically rather than asking me to paint each face
    And the sketch is visible for tracing but is not part of the model

  Scenario: Place a production cockpit
    Given I am editing a layered model
    When I add an Aegis, Daehan or LHI cockpit
    Then it appears above the model's bodies at its production size and orientation
    And the LHI option uses the Wasp cockpit only
    And I can move or remove the cockpit but cannot scale or rotate it

  Scenario: Inspect the model beside the fleet
    Given I am editing a model
    When I change its geometry
    Then I can compare the model with production fleet silhouettes at matching scale

  Scenario: Resume work in the same browser
    Given my workspace has autosaved with a reference sketch
    When I reload ShipCAD in the same browser
    Then the active model, sketch and its calibration return without a file import

  Scenario: Reopen a portable master
    Given I exported an SVG master from a draft with a reference sketch
    When I open the SVG outside ShipCAD and import it into a fresh ShipCAD workspace
    Then it shows the artwork in a standalone SVG viewer
    And ShipCAD restores the editable model without the reference sketch or its calibration

  Scenario: Reject a file that cannot restore a model
    Given I have a working draft open
    When I import an SVG with missing, invalid or unsupported ShipCAD metadata
    Then ShipCAD reports the import problem and leaves my draft unchanged

  Scenario: Hand off without publishing
    Given my model is ready for review
    When I export its SVG master and Markdown integration brief from the same draft
    Then both describe the same model for reviewed source integration
    And exporting does not change the game or register a playable ship
```
