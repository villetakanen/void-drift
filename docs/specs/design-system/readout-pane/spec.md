---
generated:
  by: "antigravity/gemini-4-neon-high"
  at: "2026-12-26T20:13:18.700Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-26T21:42:47Z"
---

# Readout pane

## Context

Lab benches, inspectors and diagnostic instruments present live measurements beside active simulations and controls. A shared Readout pane gives those tools one consistent presentation across inspector panels and narrow [Side sheet](../side-sheet/spec.md) columns.

## Blueprint

**Contract:** [`packages/design-system/src/ReadoutPane.svelte`](../../../../packages/design-system/src/ReadoutPane.svelte) (`@void-drift/design-system`).

**Usage:** [`/lab/ds/tools-and-publications/readout-pane`](../../../../packages/design-system-docs/src/content/tools-and-publications/readout-pane.mdx) (`packages/design-system-docs/src/content/tools-and-publications/readout-pane.mdx`).

### Architecture

Readout pane is a display primitive in `@void-drift/design-system`. Package, collection metadata and documentation boundaries follow [Design system](../spec.md#architecture), [Documentation layout](../documentation-layout/spec.md) and [Workspace structure](../../../ARCHITECTURE.md#workspace-structure).

| Concern | Readout pane owns | Host owns |
| --- | --- | --- |
| Structure | Semantic `<dl>` structure for supplied groups | Group definitions, order and labels |
| Readings | Display of supplied values and measurement states | Measurement, formatting, sampling, pause/resume and playback state |
| Placement | Presentation within the enclosing container | Enclosing layout, live sources and [Side sheet](../side-sheet/spec.md) width (`--side-sheet-width`) |

Visual foundations follow [Typography](../typography/spec.md), [Colour roles](../colour/spec.md#contrast-on-each-surface), [Surfaces and layers](../surfaces/spec.md) and [`tokens.css`](../../../../packages/design-system/src/styles/tokens.css). Input and viewport scope follows [developer-facing applications](../../../DESIGN.md#developer-facing-applications).

## Scenarios

```gherkin
Feature: Readout pane

  Rule: Grouped readings render ordered headings, separators and semantic name/value rows

    Scenario: Render ordered groups with text, numeric and unit readings
      Given a Readout pane receives three ordered measurement groups containing text readings, unitless numeric readings and numeric readings with units
      When the pane renders
      Then the group headings appear in the supplied order
      And separators divide adjacent groups only
      And each group exposes semantic name and value pairs associating every label with its reading and optional unit

  Rule: Values stay aligned across changing digit counts and wrapping labels

    Scenario: Keep value alignment stable when digit counts change
      Given a Readout pane inside a narrow standard Side sheet displays live numeric readings with units
      When host updates change readings from `0 ms` to `124.50 ms` and `-8.25 u`
      Then numeric values stay aligned at the trailing edge of the column
      And updating readings keeps all content within the sheet width without horizontal overflow

    Scenario: Wrap long labels without disturbing values
      Given a Readout pane inside a narrow standard Side sheet contains a measurement label longer than the available label width alongside a numeric reading with a unit
      When the pane renders
      Then the long label wraps onto multiple lines within its column
      And the reading and unit stay legible and aligned with sibling values inside the sheet width

  Rule: Zero, waiting and unavailable readings remain visually distinct

    Scenario: Distinguish zero, waiting and unavailable readings
      Given a Readout pane displays rows for an active zero reading, a reading waiting for samples and an unavailable reading
      When the pane renders without hover
      Then the zero row displays the host-formatted numeric zero reading
      And the waiting row displays a waiting cue distinct from zero and unavailable
      And the unavailable row displays an unavailable cue distinct from zero and waiting
      And visible text or symbols distinguish all three states
      When the waiting measurement receives its first sample of `0`
      Then that row updates from the waiting cue to the formatted numeric zero reading

  Rule: Pausing retains the last readings and resuming updates without shifting neighbouring controls

    Scenario: Pause and resume host measurements beside controls
      Given a live host displays changing measurements in a Readout pane beside playback and configuration controls
      When I pause the live example
      Then the Readout pane stops changing and retains the last published readings
      And neighbouring controls keep their positions
      When I resume the live example
      Then the Readout pane resumes displaying updated readings as host samples arrive
      And neighbouring controls keep their positions as digit counts change

  Rule: The Tools and publications guide demonstrates live inspector and narrow Side sheet usage

    Scenario Outline: Operate the Readout pane guide in an inspector and narrow standard Side sheet
      Given I open `/lab/ds/tools-and-publications/readout-pane` at a <width> CSS px viewport
      When I inspect the guide and operate its examples with <input> without hovering
      Then the guide shows changing measurements in an inspector panel and inside a narrow standard Side sheet
      And both placements display ordered headings, inter-group separators, text and numeric readings with optional units and distinct zero, waiting and unavailable readings
      And values in both placements stay aligned as digit counts change and long labels wrap without horizontal overflow
      When I pause and resume the live example with <input> without hovering
      Then pausing retains the last readings and resuming shows live updates without moving neighbouring controls

      Examples:
        | width | input    |
        | 1280  | mouse    |
        | 1280  | keyboard |
        | 1280  | pen      |
        | 1600  | mouse    |
        | 1600  | keyboard |
        | 1600  | pen      |
```
