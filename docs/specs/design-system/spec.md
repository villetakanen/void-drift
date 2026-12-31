---
generated:
  by: "openai-codex/gpt-6"
  at: "2026-12-29T18:23:25Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-29T19:06:36Z"
---

# Design system

## Context

Void Drift’s design system defines the visual and interaction language shared by the game, its tools and its publications. It establishes how typography, colour, surfaces, artwork and controls work together as a coherent whole.

The system is expressed through shared design foundations, reusable components and executable documentation. These give each design decision a canonical home and make it possible to extend the language consistently.

## Blueprint

The Design system, [Lab](../lab/spec.md), [Studies](../studies/spec.md) and [ShipCAD](../shipCAD/spec.md) are sibling tools; URL nesting does not confer ownership. The Design system owns shared definitions and canonical examples; peers consume them without acquiring ownership.

A component consists of three artefacts. Each answers one question and none restates another.

| Artefact | Answers | Lives in |
| --- | --- | --- |
| Spec | Why the component exists and what it must do | `docs/specs/design-system/<name>/spec.md` |
| Contract | What a consumer may rely on: props, variants, classes and tokens | CSS, Astro and Svelte source in `packages/design-system/src/`; documentation helpers in `packages/design-system-docs/src/components/` |
| Usage page | How to use the component, shown running | An MDX entry in `packages/design-system-docs/src/content/`, served at `/lab/ds/<subject>/<guide>` |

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

The collection is the registry for page identity, destination, description, source classification (production or record), display order and documentation category. Each reference entry records the contract files it covers in `defines` and lists every governing spec section in the `specs` frontmatter array, even when only one section governs the entry. The [repository checks](../../../scripts/check-contracts.mjs) validate the metadata, each referenced file and section, and shared-part coverage. No separate routing or navigation inventory enumerates the same pages.

Docs do not depend on `apps/web`: the shell passes owner examples to the [docs integration](../../../packages/design-system-docs/src/integration.mjs), and docs import them only through its `@ds-host/*` alias. The runtime library and game do not depend on docs. The [workspace boundary](../../ARCHITECTURE.md#workspace-structure) governs dependencies.

| Child spec | Scope |
| --- | --- |
| [Workbench](workbench/spec.md) | Bounded multi-pane tool layouts |
| [Instrument](instrument/spec.md) | Live activity in a document or bounded workbench |
| [Zoom](zoom/spec.md) | Magnification and framing recovery |
| [Playback](playback/spec.md) | Timeline, elapsed time and optional Play/Pause |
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
| [Switch](switch/spec.md) | Independent on/off settings |
| [SegmentedControl](segmented-control/spec.md) | One named value from a fixed set |
| [RingSlider](ring-slider/spec.md) | Bounded numeric values |
| [Tabs](tabs/spec.md) | Sibling panels |
| [ThrustPads](thrust-pads/spec.md) | Flight gutter panes and their Lab example |
| [DeckFlap](deck-flaps/spec.md) | Pause and Weapons glass on the flight deck |
| [Initials](initials/spec.md) | Three-letter player-tag entry |
| [Viewport notice](viewport-notice/spec.md) | Shared welcome and interruption presentation |
| [Game field backdrop](game-field-backdrop/spec.md) | Shared generated decorative field and scrim for Title Screen, Settings and Top Scores |

#### Surfaces and layers

The [Surfaces and layers spec](surfaces/spec.md) governs shared dialog appearance, cut surfaces, panels and scrims.

### Constraints

- Publish Design System documentation as MDX-authored collection entries only. **Legacy standalone `.astro` documentation pages are deprecated:** they are migration inputs, not a supported publishing format or alternate authoring path. Astro still hosts the site, provides the collection and routes the docs; MDX may use `.astro` components.
- `/lab/ds` is the canonical overview. Its main document gives a short introduction and contains no list of reference pages. Browse references in the existing grouped [Tray](documentation-layout/spec.md#architecture). Keep source-file and spec references in collection metadata and repository checks; do not surface them in replacement UI.
- Exactly one usage page covers each component; a page may cover several components. A leaf spec opens its Blueprint with a `**Contract:**` line that lists the source files governed by that component, then a `**Usage:**` line that links the page's route to its MDX entry, as in [Tray](tray/spec.md#blueprint). The ThrustPads Usage line links to its live example at [/lab/controls](../../../apps/web/src/pages/lab/controls.astro). Every shared input and stylesheet is covered. Raise a gap in shared-part coverage instead of rebuilding the part locally.
- Design System URLs may change during alpha. Publish guides and their live examples in the Design System layout at descriptive subject and guide paths under `/lab/ds`.
- Components and Canvas use shared token roles. Interface information uses text roles; identity, actions and selection use their matching roles. The Canvas role and typography API is framework-free. Canvas mirrors match the corresponding CSS tokens. The shell’s `theme-color` matches the CSS `--color-void` token.
- Screens compose shared primitives; hosts own content and layout, while [game-specific artwork](colour/spec.md#game-and-status-colours) and physics values retain their game-owned definitions. Feature specs use current shared names rather than local replacements. Shared controls and stateful consumers retain their specified keyboard, pointer and touch behavior.
- Documentation and examples are not reachable from the player entry. Study-local decisions and historical records retain their own scope. Changing appearance preserves authored data and gameplay state.
- Changing a shared definition is design work: update the component's spec, contract and usage page together.

## Scenarios

```gherkin
Feature: Design system

  Scenario: Browse reference pages from the overview
    Given Choices, Instrument parts and Tray are published
    When I open /lab/ds
    Then the main document shows a short introduction without a list of reference pages
    And the grouped Tray links to each of those references by its collection title
    When I follow Instrument parts
    Then the guide documents instrument-scoped parts together and distinguishes shared parts from specific displays

  Scenario: Check reference metadata
    Given Choices and Tray are published
    When I inspect their collection entries
    Then Choices names the SegmentedControl and Switch source files in defines
    And its specs array links directly to the Architecture section of each component spec
    And Tray names its source file in defines and its governing section in a one-element specs array

  Scenario: Find the three artefacts of a component
    Given SegmentedControl and Switch are shared components covered by the Choices page
    When I read each component’s spec
    Then its Blueprint opens with a Contract line naming that component’s source file and a Usage line linking its canonical route to its MDX entry
    And their source files alone define their props, variants, classes and tokens
    And no other collection entry names either source file in defines

  Scenario: Publish and withdraw an MDX entry
    Given an MDX-authored entry with live examples is not required for shared-part coverage
    When the entry is published in the collection
    Then its canonical page and live examples work
    And the Design system Tray and Design system section of the Lab index include it without edits to extra page lists
    When the entry is withdrawn and documentation is published again
    Then the page and those discovery entries are absent
    And remaining pages retain their relative display order without edits to extra page lists

  Scenario: Follow an internal link to a guide
    Given a guide has a canonical subject and guide path in the collection
    When I follow any repository link to the guide, including links in other guides, specs and Lab pages
    Then its canonical page opens with its content, live examples and working controls
    And its MDX filename, page heading and collection title use the same guide name

  Scenario: Rename a shared primitive
    Given a shared control has production, Lab and study consumers
    When its public component name changes
    Then all live shared-component imports and collection entry source-file references use the current name
    And its props, bindings, appearance and input behavior remain intact
    And studies using the shared control use its current API and retain ownership of local experiments and historical terminology
```
