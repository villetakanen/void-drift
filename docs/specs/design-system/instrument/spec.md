---
generated:
  by: "openai-codex/gpt-6"
  at: "2026-12-29T06:30:04Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-29T06:31:28Z"
---

# Instrument

## Context

An instrument is an interactive tool for examining and developing the game. It lets a designer isolate something of interest, observe its behaviour and explore how changes affect it.

A designer might examine how a ship responds to thrust, compare the trajectories of two vehicles, inspect the light emitted by a weapon or adjust the appearance of a planet.

An instrument is an application in its own right. Ideally, it occupies the entire screen. The Instrument container gives its contents as much working space as the surrounding context permits.

In a design study, the instrument occupies the viewport and snaps into place as the reader reaches it. The reader can operate it in place and continue scrolling to resume reading. In a workbench, the instrument fills the space available alongside the surrounding application.

Instruments share familiar controls and conventions so that a designer who knows how to operate one instrument can readily operate another.

## Blueprint

**Contract:** [Instrument](../../../../packages/design-system/src/Instrument.svelte)

**Usage:** [/lab/ds/tools-and-publications/instrument](../../../../packages/design-system-docs/src/content/tools-and-publications/instrument.mdx)

### Architecture

Every instrument has a live activity and at least one [Side sheet](../side-sheet/spec.md) in overlay mode. Operating controls are optional.

The activity fills the instrument. Controls and sheets sit over it and keep their size as the activity scales.

| Mode | Behaviour |
| --- | --- |
| `workbench` (default) | Fills the space its parent provides. |
| `study` | Fills the viewport between passages. The document controls scroll snapping. |

## Scenarios

```gherkin
Feature: Instrument

  Scenario: Operate an instrument within a study
    Given a study places an instrument between two passages
    When I scroll to the instrument
    Then it snaps into place and I can operate it there
    When I continue scrolling
    Then I resume reading in the same column with navigation still available

  Scenario: Resize a workbench
    Given I am examining a feature in the activity
    When I change the width or height of the workbench
    Then the activity fits the resized area and preserves my current view
    And the controls retain their size

  Scenario: Adjust settings
    Given the activity is running
    When I expand or collapse a side sheet
    Then the activity retains its dimensions, position and scale
```
