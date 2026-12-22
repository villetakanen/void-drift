---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-22T07:08:25Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-22T07:26:49Z"
---

# Design system

## Context

The Design system is the working reference for [Void Drift’s visual and interaction language](../../DESIGN.md). It brings together the controls, styles and artwork shared by the game and its tools.

The guides at `/lab/ds` explain when to use each design and demonstrate it with the shared implementation. For example, the Choices guide and the Options screen use the same `Switch` component, so a change to its behaviour appears in both.

## Blueprint

| Package | What it provides |
| --- | --- |
| Website · `@void-drift/design-system-docs` | Its [Astro integration](../../../packages/design-system-docs/src/integration.mjs) publishes guides, live examples and catalogue navigation at `/lab/ds` under the [web host contract](../web/spec.md#blueprint). |
| Library · `@void-drift/design-system` | Its [public entry points](../../../packages/design-system/package.json) export components, typography, styles, tokens and Canvas helpers independently of the website. These give the HUD, menus and tools their common utilitarian sci-fi appearance. |

A component consists of three artefacts. Each answers one question and none restates another.

| Artefact | Answers | Lives in |
| --- | --- | --- |
| Spec | Why the component exists and what it must do | `docs/specs/design-system/<name>/spec.md` |
| Contract | What a consumer may rely on: props, variants, classes and tokens | CSS, Astro and Svelte source in `packages/design-system/src/` and documentation helpers in `packages/design-system-docs/src/components/`, or the web component for ThrustPads |
| Usage page | How to use the component, shown running | An MDX entry in `packages/design-system-docs/src/content/`, served at `/lab/ds/<page>`, or the Lab controls page for ThrustPads |

### Architecture

```mermaid
flowchart LR
    Runtime["@void-drift/design-system · UI, styles, tokens, self-hosted fonts and Canvas API"]
    Docs["@void-drift/design-system-docs · private executable documentation"]
    Collection["Schema-backed Astro content collection · MDX entries"]
    Shell["apps/web · Astro shell"]
    ExampleSources["Game and Lab example modules"]
    Consumers["Game, Lab, Studies and ShipCAD"]
    Discovery["Routes · Design system Tray"]
    Docs -->|uses| Runtime
    Consumers -->|use| Runtime
    Docs -->|exports| Collection
    Shell -->|registers| Collection
    Shell -->|mounts routes from| Docs
    Collection -->|published entries drive| Discovery
    ExampleSources -->|provide examples| Shell
    Shell -->|supplies example modules| Docs
    Docs -->|can use public example exports from| ExampleSources
```

The collection is the registry for page identity, destination, description, source classification (production or record), display order and primary catalogue group. Task phrases, intended consumers and related entry IDs support contextual links and lookup. Each guide lists the source files whose contract it documents in `defines` and links its default governing spec section in `spec`. A lookup entry can override that reference with its own `spec`. Files used only to run an example stay out of `defines`. The [repository checks](../../../scripts/check-contracts.mjs) validate the metadata, related entry IDs, file and section references, and shared-part coverage. No separate routing or navigation inventory enumerates the same pages.

The website runs without importing `apps/web`. The shell passes example modules to the [docs integration](../../../packages/design-system-docs/src/integration.mjs), and docs import them only through its `@ds-host/*` alias. Authored examples can import public example exports without mounting their originating applications. Documentation helpers stay private to the website. The [workspace boundary](../../ARCHITECTURE.md#workspace-structure) governs dependencies.

| Child spec | Scope |
| --- | --- |
| [Side sheet](side-sheet/spec.md) | Standard tool options and instrument overlays |
| [Site layout](site-layout/spec.md) | Shared Sites layout with an optional inspector |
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
| [Workbench fields](workbench-fields/spec.md) | Labelled native number and select fields for tools |
| [Ring slider](ring-slider/spec.md) | Bounded numeric input |
| [Thrust pads](thrust-pads/spec.md) | Flight thrust control |
| [Deck flaps](deck-flaps/spec.md) | Pause, weapon choices and low-energy status |
| [Segmented control](segmented-control/spec.md) | Select one value from a fixed set |
| [Switch](switch/spec.md) | Toggle a binary setting |
| [Tabs](tabs/spec.md) | Navigate between panels |
| [Initials](initials/spec.md) | Three-letter player-tag entry |
| [Viewport notice](viewport-notice/spec.md) | Shared welcome and interruption presentation |
| [Game field backdrop](game-field-backdrop/spec.md) | Shared generated decorative field and scrim for Title Screen, Settings and Top Scores |

#### Surfaces and layers

The [Surfaces and layers spec](surfaces/spec.md) governs shared dialog appearance, cut surfaces, panels and scrims.

### Constraints

- Publish guides as MDX-authored collection entries. MDX can embed Astro components. The [documentation layout](documentation-layout/spec.md) governs the overview and guide presentation. Source-file and spec references stay in collection metadata and repository checks.
- Exactly one usage page covers each component. A page may cover several components. A Design system component leaf spec opens its Blueprint with a `**Contract:**` line that lists only the source files it governs, all of which appear in the owning collection entry’s page or lookup `defines`, then a `**Usage:**` line that links the page's route to its MDX entry, as in [Tray](tray/spec.md#blueprint). For ThrustPads, the Usage line links `/lab/controls` to [the Lab controls page](../../../apps/web/src/pages/lab/controls.astro). The [Flight controls entry](../../../packages/design-system-docs/src/content/flight-controls.mdx) owns its lookup: `href` points to that route, `defines` names the web component and `spec` points to Thrust pads. Every shared input and stylesheet is covered. Raise a gap in shared-part coverage instead of rebuilding the part locally.
- Historical Design System addresses are unsupported: do not serve the docs or issue redirects at those addresses. Keep their content and live examples in the Design System layout under `/lab/ds`, with the same slugs.
- Components and Canvas use shared token roles. Interface information uses text roles. Identity, actions and selection use their matching roles. The Canvas role and typography API is framework-free. Canvas mirrors match the corresponding CSS tokens. The [web host contract](../web/spec.md#blueprint) governs use of the void token in document metadata.
- Shared primitives leave content and layout to their hosts and preserve their keyboard, pointer and touch contracts. Game code defines [game-specific artwork](colour/spec.md#game-and-status-colours) and physics values. Appearance changes preserve authored data and gameplay state.
- The [web host contract](../web/spec.md#blueprint) governs player isolation. Publishing a study example or historical record preserves its original scope.
- Changing a shared definition is design work: update the component's spec, contract and usage page together.

## Scenarios

```gherkin
Feature: Design system

  Scenario: Enter the website independently
    Given the web host mounts the Design system with its example inputs and no other developer application
    When I open /lab/ds directly and follow Instrument parts from the catalogue
    Then /lab/ds/instrument-parts opens its guide and live examples
    And the guide distinguishes shared instrument parts from display-specific parts

  Scenario: Follow a published URL after regrouping
    Given I have bookmarked a published guide
    When its primary catalogue group changes
    Then its existing URL still opens that guide

  Scenario: Select a fixed zoom level
    Given I am reading Slider in Workbench
    When I follow its link for fixed zoom labels
    Then Choices in Game interface shows SegmentedControl for selecting one level

  Scenario: Give the Hangar a heading and navigation
    Given I am reading Actions in Game interface
    When I follow its link for a heading with navigation
    Then Page header in Editorial shows how to host that navigation

  Scenario: Distinguish publication styles from documentation helpers
    Given I need to publish a table in the Field Guide
    When I read the editorial recommendations
    Then they exclude private documentation helpers

  Scenario: Check reference metadata
    Given Choices and Tray are published
    When I inspect their collection entries
    Then Choices names the SegmentedControl and Switch source files in defines
    And its page-level spec points to Segmented control and the Switch lookup entry points to the Switch spec
    And Tray names its current source file and spec section in the same fields

  Scenario: Distinguish documented source files from example dependencies
    Given several pages use surfaces.css or testing-marking.ts in examples
    When I inspect defines across the collection
    Then only Surfaces lists surfaces.css in defines
    And only Parts lists testing-marking.ts in defines

  Scenario: Reject a dangling related entry
    Given a reference links to a related entry ID
    When repository checks find no entry with that ID
    Then the reference fails validation

  Scenario: Find the three artefacts of a component
    Given SegmentedControl and Switch are shared components covered by the Choices page
    When I read each component’s spec
    Then its Blueprint opens with a Contract line naming only that component’s source file and a Usage line linking /lab/ds/choices to its MDX entry
    And their source files alone define their props, variants, classes and tokens
    And no other collection entry names either source file in defines

  Scenario: Publish and withdraw an MDX entry
    Given an MDX-authored entry with live examples is not required for shared-part coverage
    When the entry is published in the collection
    Then its canonical page and live examples work
    And the published catalogue includes it without edits to extra page lists
    When the entry is withdrawn and documentation is published again
    Then the page and its catalogue entry are absent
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
    And the control preserves its prop contract, bindings, appearance and input semantics
    And studies that import the shared control use its current API
    And each study retains ownership of its local experiments and historical terminology
```
