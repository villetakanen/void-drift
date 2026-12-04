---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-03T12:16:40Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-03T11:02:07Z"
---

# Design system

## Context

Game and tool makers need shared visual definitions to keep the HUD, menus and Lab in the same utilitarian sci-fi neon register.

## Blueprint

The Design system, [Lab](../lab/spec.md), [Studies](../studies/spec.md) and [ShipCAD](../shipCAD/spec.md) are sibling tools; URL nesting does not confer ownership. The Design system owns shared definitions and canonical examples; peers consume them without acquiring ownership.

### Architecture

```mermaid
flowchart LR
    Runtime["@void-drift/design-system · UI, styles, tokens, self-hosted fonts and Canvas API"]
    Docs["@void-drift/design-system-docs · private executable documentation"]
    Collection["Schema-backed Astro content collection · MDX entries"]
    Shell["apps/web · Astro shell"]
    Owners["Game and Lab example owners"]
    Consumers["Game, Lab, Studies and ShipCAD"]
    Discovery["Routes · Design system Tray · /lab index section"]
    LabRail["Lab rail · independent navigation"]
    Docs -->|uses| Runtime
    Consumers -->|use| Runtime
    Docs -->|exports| Collection
    Shell -->|registers| Collection
    Shell -->|mounts routes from| Docs
    Collection -->|published entries drive| Discovery
    Owners -->|provide examples for composition| Shell
    Shell -->|supplies owner examples| Docs
    Docs -->|can use public example exports from| Owners
    Shell -->|owns navigation| LabRail
```

The collection is the registry for page identity, destination, description, source classification (production or record), display order and documentation category. Each reference entry records its defining files in `defines` and its current contract section in `spec`. The [repository checks](../../../scripts/check-contracts.mjs) validate the metadata, file and section references, and shared-part coverage. No separate routing or navigation inventory enumerates the same pages.

Docs never import back into `apps/web`; the runtime library and game do not depend on docs. The [workspace boundary](../../ARCHITECTURE.md#workspace-structure) governs dependencies.

| Child contract | Scope |
| --- | --- |
| [Side sheet](side-sheet/spec.md) | Standard tool options and instrument overlays |
| [Page header](page-header/spec.md) | Page identity, navigation and container adaptation |
| [Component frame](component-frame/spec.md) | Dashed example box and width container |
| [Documentation layout](documentation-layout/spec.md) | Collection route and shared documentation shell |
| [Documents grid](documents-grid/spec.md) | Responsive placement inside the document |
| [Tray](tray/spec.md) | Shared navigation component and canonical demo |
| [Typography](typography/spec.md) | Type definitions and behavior |
| [Colour roles](colour/spec.md) | Semantic CSS and Canvas colour roles |
| [Facet shade ramps](facet-shade-ramps/spec.md) | Shared game art shade tokens and their live reference |
| [Color Token](color-token/spec.md) | Reusable colour swatch for documentation |
| [TokenTable](token-table/spec.md) | Reusable token table for documentation |
| [Ship part artwork](artwork/spec.md) | Shared artwork marks |
| [Ship cockpits](cockpits/spec.md) | Manufacturer SVG masters, catalog and stamp API |
| [Identity](identity/spec.md) | Identity definitions and behavior |
| [Actions](actions/spec.md) | Shared actions |
| [Toolbar](toolbar/spec.md) | Compact developer-tool rail and standalone pressed tool control |
| [Input presentation](inputs/spec.md) | Tabs, RingSlider, thrust-pad presentation and [deck flaps](inputs/spec.md#deck-flaps) |
| [Choice controls](choices/spec.md) | SegmentedControl, Switch and usage boundaries |
| [Initials](initials/spec.md) | Three-letter player-tag entry |
| [Game field backdrop](game-field-backdrop/spec.md) | Shared generated decorative field and scrim for Title Screen, Settings and Top Scores |

#### Surfaces and layers

The [Surfaces and layers contract](surfaces/spec.md) governs shared dialog appearance, cut surfaces, panels and scrims.

### Constraints

- Publish Design System documentation as MDX-authored collection entries only. **Legacy standalone `.astro` documentation pages are deprecated:** they are migration inputs, not a supported publishing format or alternate authoring path. Astro still hosts the site, provides the collection and routes the docs; MDX may use `.astro` components.
- `/lab/ds` is the canonical overview. Its main document gives a short introduction and contains no list of reference pages. Browse references in the existing grouped [Tray](documentation-layout/spec.md#architecture). Keep source-file and contract references in collection metadata and repository checks; do not surface them in replacement UI.
- Every app-wide shared part has one canonical page at `/lab/ds/<name>`; instrument-scoped parts share one page. Every shared input and stylesheet is covered. Raise a gap in shared-part coverage instead of rebuilding the part locally.
- Historical Design System addresses are unsupported: do not serve the docs or issue redirects at those addresses. Keep their content and live examples in the Design System layout under `/lab/ds`, with the same slugs.
- Components and Canvas use shared token roles. Interface information uses text roles; identity, actions and selection use their matching roles. The Canvas role and typography API is framework-free. Canvas mirrors match the corresponding CSS tokens. The shell’s `theme-color` matches the CSS `--color-void` token.
- Screens compose shared primitives; hosts own content and layout, while [game-specific artwork](colour/spec.md#game-and-status-colours) and physics values retain their game-owned definitions. Feature specs use current shared names rather than local replacements. Shared controls and stateful consumers retain their specified keyboard, pointer and touch behavior.
- Documentation and examples are not reachable from the player entry. Study-local decisions and historical records retain their own scope. Changing appearance preserves authored data and gameplay state.
- Changing a shared definition is design work: update the definition, this contract and its live design-system reference together.

## Scenarios

```gherkin
Feature: Design system

  Scenario: Browse reference pages from the overview
    Given Choices, Instrument parts and Tray are published
    When I open /lab/ds
    Then the main document shows a short introduction without a list of reference pages
    And the grouped Tray links to those references, with Tray itself under Components
    When I follow Instrument parts
    Then /lab/ds/instrument-parts documents instrument-scoped parts together and distinguishes shared parts from specific displays

  Scenario: Check reference metadata
    Given Choices and Tray are published
    When I inspect their collection entries
    Then Choices names the SegmentedControl and Switch source files in defines and points to their contract section in spec
    And Tray names its current source file and contract section in the same fields

  Scenario: Publish and withdraw an MDX entry
    Given an MDX-authored entry with live examples is not required for shared-part coverage
    When the entry is published in the collection
    Then its canonical page and live examples work
    And the Design system Tray and Design system section of the Lab index include it without edits to extra page lists
    When the entry is withdrawn and documentation is published again
    Then the page and those discovery entries are absent
    And remaining pages retain their relative display order without edits to extra page lists

  Scenario Outline: Open an unsupported historical address
    Given the migrated entry is published at <canonical>
    When I open <historical> directly
    Then it neither serves Design System documentation nor redirects
    And Design System discovery links to <canonical> instead of <historical>
    When I open <canonical> directly
    Then the migrated content and live examples work in the Design System layout

    Examples:
      | historical      | canonical          |
      | /lab/tokens     | /lab/ds/tokens     |
      | /lab/typography | /lab/ds/typography |
      | /lab/surfaces   | /lab/ds/surfaces   |
      | /lab/logomark   | /lab/ds/logomark   |

  Scenario: Rename a shared primitive
    Given a shared control has production, Lab and study consumers
    When its public component name changes
    Then all live shared-component imports and collection entry source-file references use the current name
    And its state contract and input behavior remain intact
```
