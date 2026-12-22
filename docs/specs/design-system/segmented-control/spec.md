---
title: "Segmented control"
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-21T21:25:32Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-21T21:25:48Z"
---

# Segmented control

## Context

A segmented control is a group of native HTML radio buttons styled as adjacent segments. Selecting one option deselects the previous one.

## Blueprint

**Contract:** [`packages/design-system/src/SegmentedControl.svelte`](../../../../packages/design-system/src/SegmentedControl.svelte)

**Usage:** [/lab/ds/choices](../../../../packages/design-system-docs/src/content/choices.mdx)

### Architecture

[Design system](../spec.md) · [Tokens](../../../../packages/design-system/src/styles/tokens.css)

“Toggle” describes a state-changing action or an explicit toggle button. Developer command rows follow the [Toolbar spec](../toolbar/spec.md).

- Native radios form a named group and bind the selected string value to the host.
- Inspection choices preserve game definitions, saved values and authored data unless the user deliberately edits them.
- Every shared segmented choice imports `SegmentedControl`; the registry names its real source file.
- A segmented control has one cut-button outline split into equal parts, with 8px inline padding per option. `stretch` fills its host with equal segments.
- By default, segments occupy one row. The opt-in `wrap` rendition arranges
  them in two equal-width columns in option order and lets long labels wrap
  within their segments. Native radio semantics, value binding and keyboard
  behavior stay the same. The [ShipCAD cockpit selector](../../shipCAD/editor/mesh-selection/tool-options/spec.md#cockpit-options) uses this rendition for long cockpit names in the Layers pane.
- The selected segment uses selected lime; other segments use elevation 2 and an action tint on hover.
- Focus, hover, disabled and reduced-motion treatments use shared foundations.
- Consumer layouts accommodate the full shared control hit area at supported widths.
- The Lab guide demonstrates wrapped and single-row choices, unavailable options and suffixes.

## Scenarios

```gherkin
Feature: Segmented control

  Scenario: Choose the ship preview mode
    Given Plan and View are alternatives for one ship preview
    When I choose View in SegmentedControl
    Then View is the selected radio value
      And the fitting and selected mount remain unchanged

  Scenario: Select a cockpit with a wrapped label
    Given the ShipCAD cockpit selector uses wrap and Aegis is selected
      And Aegis/Advance Mk.2 is too long to fit on one line in its segment
    When I focus Aegis and press Right Arrow
    Then Aegis/Advance Mk.2 is the selected radio value
      And its full label is visible across multiple lines in its segment

  Scenario Outline: Read the Choices guide at supported widths
    Given the viewport is <width> CSS pixels wide
    When I open /lab/ds/choices
    Then a visible gap separates Corvette from its Unavailable suffix
      And the ship facts align across the options
      And each cockpit name appears in full in the two-column selector, wrapping when needed

    Examples:
      | width |
      | 1280  |
      | 1600  |

  Scenario: Retain an unavailable selected value
    Given a segmented option is selected
    When it becomes disabled
    Then it remains selected without changing the bound value
      And the unavailable option stays visible
    When I use arrow selection to choose an available option
    Then selection skips the unavailable option and the bound value updates

  Scenario: Read supporting facts
    Given an option has details and a suffix
    When I inspect its accessible information
    Then its name is the option label and its description includes the details
      And the details wrap with the option

  Scenario: Try a Choices guide example
    Given I have saved settings and a saved ship build
    When I change a segmented choice in the guide
    Then only the example changes
      And my saved settings and build retain their values
```
