---
title: "Choice controls"
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-02T13:42:17Z"
verified: []
---

# Choice controls

## Context

Choice controls let players and Lab users select a value or enable a setting.
Their names describe their task, even when they share a cut-corner appearance.
The comparison with content-owning Tabs is `/lab/ds/game-interface/tabs`.

The [ShipCAD cockpit selector](../../shipCAD/editor/mesh-selection/tool-options/spec.md#cockpit-options)
uses the wrapped rendition to keep long names such as `Aegis/Advance Mk.2`
readable in the Layers pane.

## Blueprint

**Contract:** `packages/design-system/src/SegmentedControl.svelte`, `packages/design-system/src/Switch.svelte`

**Usage:** [/lab/ds/game-interface/choices](../../../../packages/design-system-docs/src/content/game-interface/choices.mdx)

### Architecture

- [SegmentedControl](../../../../packages/design-system/src/SegmentedControl.svelte)
  renders native radios in a named group. It takes `options`, bindable string
  `value`, group `label`, optional `stretch`, `wrap`, `details`, `disabledOptions`
  and an `optionSuffix` snippet receiving the option label.
- [Switch](../../../../packages/design-system/src/Switch.svelte) wraps a
  native checkbox. It takes bindable boolean `checked`, optional `id`,
  `disabled` and `aria-describedby`. A containing or associated label names it.
- [Tabs](../../../../packages/design-system/src/Tabs.svelte) owns panels
  under the [Tabs contract](../inputs/spec.md#tabs).
- Styling uses the shared [tokens](../../../../packages/design-system/src/styles/tokens.css).
  Consumers own layout and setting side effects, including fitting changes and
  configuration creation. Functional bindings preserve those side effects.

### Constraints

- Independent enable/disable settings use `Switch` in production and current Lab surfaces.
- Named alternatives use `SegmentedControl`, including two-option choices backed by booleans.
- Sibling workspaces use `Tabs`; drawing parameters in one preview remain value choices.
- Commands use buttons; selection/engagement buttons retain their appropriate pressed state.
- Checkboxes represent item inclusion or form selection when that is the actual task.
- “Toggle” describes a state-changing action or an explicit toggle button, rather than a radio primitive. The compact developer-only [Toolbar](../toolbar/spec.md) pattern does not replace these choice controls.
- Shared-component consumers in studies use the current API; study-local experiments and historical terminology remain study-owned.
- Switch exposes native checkbox semantics, Space behavior and boolean checked state.
- Inspection choices preserve game definitions, saved values and authored data unless the user deliberately edits them.
- Every shared segmented choice imports `SegmentedControl`; the registry names its real source file.
- A segmented control has one cut-button outline split into equal parts, with 8px inline padding per option. `stretch` fills its host with equal segments.
- By default, segments occupy one row. The opt-in `wrap` rendition arranges
  them in two equal-width columns in option order and lets long labels wrap
  within their segments. Native radio semantics, value binding and keyboard
  behavior stay the same.
- The selected segment uses selected lime; other segments use elevation 2 and an action tint on hover.
- Native radios provide arrow selection; disabled options stay visible and are skipped by keyboard selection.
- Disabling the selected option preserves its value until a deliberate supported choice.
- Details wrap with the option and are accessible descriptions; suffix content preserves the option's accessible name.
- Switch has an 88×44px hit area, an 80×30px track and a cut marker displaying OFF or ON.
- Switch names stay stable as state changes; optional supporting copy is a description.
- Focus, hover, disabled and reduced-motion treatments use shared foundations.
- The canonical Lab at `/lab/ds/game-interface/choices` shows the wrapped two-column rendition
  with a long label that wraps, alongside other segmented variants, unavailable
  choices, suffixes and described/off/on/disabled switches.
- Renaming a component preserves its prop contract, bindings, appearance and input semantics.
- Changing a setting invokes its existing side effects, rather than only changing its visual state.
- Run/Pause, Reset and Burst remain commands; held thrust and fitted-part selection remain their own interactions.
- Switch role and settings persistence remain compatible with existing checkbox-based consumers.
- Consumer layouts accommodate the full shared control hit area at supported widths.

## Scenarios

```gherkin
Feature: Choice controls

  Scenario: Choose a named value rather than toggling a setting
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

  Scenario: Operate an independent setting
    Given Speed camera is off and its label names a Switch
    When I focus it and press Space
    Then its native checkbox is checked and its marker reads ON
    And its accessible name remains Speed camera

  Scenario: Retain an unavailable selected value
    Given a segmented option is selected
    When it becomes disabled
    Then it remains selected without changing the bound value
    And arrow selection skips that unavailable option

  Scenario: Read supporting facts
    Given an option has details and a suffix
    When I inspect its accessible information
    Then its name is the option label and its description includes the details

  Scenario: Preserve enabling side effects
    Given energy analysis is disabled in a Motion instrument
    When I enable its Switch
    Then its validated analysis configuration is created
    And disabling it removes that configuration without changing motion settings

  Scenario: Open a workspace rather than changing a value
    Given the Hangar offers sibling ship workspaces
    When I activate another ship tab
    Then Tabs exposes its associated workbench panel
    And the row retains tab semantics rather than radio or checkbox semantics
```
