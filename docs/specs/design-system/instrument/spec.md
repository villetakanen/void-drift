---
generated:
  by: "openai-codex/gpt-6"
  at: "2026-12-30T17:29:51Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-29T19:52:03Z"
---

# Instrument

## Context

An instrument is an interactive tool for examining and developing the game. It lets a designer isolate something of interest, observe its behaviour and explore how changes affect it.

A designer might examine how a ship responds to thrust, compare the trajectories of two vehicles, inspect the light emitted by a weapon or adjust the appearance of a planet.

An instrument is an application in its own right. Ideally, it occupies the entire screen. The Instrument container gives its contents as much working space as the surrounding context permits.

In a design study, the instrument occupies the viewport and snaps into place as the reader reaches it. The reader can operate it in place and continue scrolling to resume reading. In a workbench, the instrument fills the space available alongside the surrounding application.

Instruments share familiar controls and conventions so that a designer who knows how to operate one instrument can readily operate another. The optional Info Pane lets a designer see the current settings and share the same text with an agent.

## Blueprint

**Contract:** [Instrument](../../../../packages/design-system/src/Instrument.svelte)

### Architecture

Every instrument has a live activity and at least one [Side sheet](../side-sheet/spec.md) in overlay mode. Operating controls are optional.

The [Instrument usage page](../../../../packages/design-system-docs/src/content/tools-and-publications/instrument.mdx) demonstrates [Zoom](../zoom/spec.md) and [Playback](../playback/spec.md) together in the container.

The experiment controls framing, timing and replay. It opens at an instant that shows what the designer is investigating and chooses whether to loop or stop at the end.

When the activity is fully offscreen or hidden, it stops advancing and rendering frames.

The host supplies only plain text for the optional Info Pane. Instrument owns the pane’s layout, copy control, feedback and manual fallback.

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
    And the instrument controls and sheet use shared UI typography independent of the surrounding prose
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
    And any bottom controls retain their position and dimensions and remain operable

  Scenario: Watch measurements while adjusting settings
    Given the host supplies current settings text
    When I expand or collapse the side sheet
    Then a small translucent Info Pane stays visible in the upper right of the activity beside the sheet
    And I can select its text and operate its “Copy settings” icon button in either sheet state
    When I adjust a setting
    Then the pane shows its current value

  Scenario: Open an instrument without settings text
    Given the host supplies no settings text
    When I open the instrument
    Then the activity has no Info Pane or “Copy settings” action

  Scenario: Use the controls with the sheet collapsed
    Given an instrument offers Zoom and Playback
    When I collapse the sheet
    Then Zoom remains available in the upper left and Playback at the bottom of the activity

  Scenario: Inspect a burn at the selected tick
    Given Playback includes BurnRow to the left of its timeline
    When I select a tick
    Then the activity, BurnRow and Playback show the same tick
    When the instrument omits BurnRow
    Then the timeline spans the available width

  Scenario: Return to an activity
    Given the activity was fully offscreen or hidden
    When it becomes visible again
    Then it shows the tick it held when it left view
    And playback resumes from there only if it was playing before

  Rule: Sharing settings preserves the current view, playback state and side sheet state

    Scenario: Share the settings shown in the Info Pane
      Given the Info Pane uses abbreviated labels to identify the experiment, current settings and view
      And it shows relevant readings with exact values, units and any time or sample needed to interpret them
      When I activate the icon button named “Copy settings”
      Then the clipboard contains exactly the text the pane displayed at that instant
      And the pane shows confirmation that assistive technology can announce

    Scenario: Copy manually while the activity continues
      Given the activity is running and clipboard access is unavailable
      When I activate “Copy settings”
      Then the Info Pane offers the exact text captured at activation for selection and manual copying
      And that text stays fixed as the activity advances
```
