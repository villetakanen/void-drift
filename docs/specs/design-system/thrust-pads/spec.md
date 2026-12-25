---
title: "ThrustPads"
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-25T08:07:51Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-25T10:00:51Z"
---

# ThrustPads

## Context

Players hold turn or burn controls in the two side gutters. Stars remain visible through the panes. In flight, the panes show the controls the player holds.

## Blueprint

**Contract:** [`apps/web/src/components/controls/ThrustPads.svelte`](../../../../apps/web/src/components/controls/ThrustPads.svelte)

**Usage:** [/lab/controls](../../../../apps/web/src/pages/lab/controls.astro)

### Architecture

[Design system](../spec.md) owns shared focus and reduced-motion treatments.

[Controls](../../game/controls/spec.md#feedback) governs pad arrangement, appearance, action resolution and lighting. Each gutter uses two uncut panes with disjoint geometry so their tints never stack. The markings use the UI type family and `--color-text`. Android green is reserved for the world HUD, arrival countdown and title-screen information. The pane colours come from the [design tokens](../../../../packages/design-system/src/styles/tokens.css).

ThrustPads draws and hit-tests each gutter with the same geometry. It reports the touched pad for each pointer and lights the pads supplied by the host.

## Scenarios

```gherkin
Feature: ThrustPads

  Scenario Outline: Preview a lighting state in the Lab
    Given no pointer is pressing a pad on /lab/controls
    When I select <state>
    Then the readout shows "Shown: <state>"
    And only <panes> light over the Practice starfield in this illustrative preset

    Examples:
      | state | panes                         |
      | none  | no panes                      |
      | L     | the left turn pane            |
      | R     | the right turn pane           |
      | LR    | both burn panes               |
      | LF    | both burn panes and left turn |
      | RF    | both burn panes and right turn |

  Scenario: Live presses override the preview
    Given I have selected L on /lab/controls
    When I hold both upper turn panes with separate pointers
    Then all four panes light and the readout shows "Pressed: LR"
    When I release the left pointer
    Then only the right turn pane lights and the readout shows "Pressed: R"
    When I release the remaining pointer
    Then the left turn pane alone lights and the readout shows "Shown: L"
```
