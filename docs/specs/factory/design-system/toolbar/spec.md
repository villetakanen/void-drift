---
generated:
  by: openai-codex/gpt-6.1-terra
  at: "2026-11-29T12:48:00Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-29T12:47:25Z"
---

# Toolbar

## Context

A view can need many tools available at once without letting the controls take over the space used for the work itself. A toolbar keeps those tools together in a compact, predictable place. Use it when the view needs that density, not simply to make a group of controls smaller.

## Blueprint

A **ToolRail** selects one editing mode. A **ToolToggle** turns one tool on or off independently. The [Design system](../spec.md) shares the controls, not the workbench workflow.

### Architecture

| Part | Location | Responsibility |
| --- | --- | --- |
| Grouped surface | [`Toolbar.svelte`](../../../../../packages/design-system/src/Toolbar.svelte) | Labelled visual wrapper for ordered, nonempty mode rails, with decorative separators between them. |
| Mode rail | [`ToolRail.svelte`](../../../../../packages/design-system/src/ToolRail.svelte) | Named vertical radio group, exclusive checked state, local focus and keyboard navigation, and tool hints. |
| Pressed tool | [`ToolToggle.svelte`](../../../../../packages/design-system/src/ToolToggle.svelte) | Standalone native button with a stable accessible name and host-supplied `aria-pressed` state. |
| Workbench | For example, [ShipCAD hull authoring](../../../shipCAD/hull-authoring/spec.md) | Supplies names, icons, availability and state. Owns placement, tool effects, focus handoff outside the controls and shortcut bindings. A shortcut on a tool advertises the key; it does not bind it. |
| Canonical reference | [`toolbar.mdx`](../../../../../packages/design-system-docs/src/pages/ds/toolbar.mdx), served at `/lab/ds/toolbar` | Demonstrates the real controls in the shared documentation layout and explains how to compose them. The overview entry follows the [Design system](../spec.md) source-file and contract reference rule. |

The docs package consumes the runtime controls. Neither control depends on docs, the Astro shell, ShipCAD or the game. Docs and their live examples stay out of the player entry under the [workspace boundary](../../monorepo/spec.md#current-design-system-dependency-boundary).

### Constraints

| Boundary | Rule |
| --- | --- |
| Density | Rail targets are 28 × 28 CSS px. Pressed tools are at least 24 CSS px on both axes. This pattern is for dense workbenches and their demonstrations under the [Factory input policy](../../spec.md#developer-tool-input-and-viewport-support). It does not change the [Actions](../actions/spec.md) minimum, replace [Choices](../choices/spec.md), or extend compact targets to player controls. |
| Composition | A rail contains only named mode radios: no independent toggles, commands or nested groups. A toolbar may place separate named rails on one surface, separated only between nonempty rails; it does not create an ARIA toolbar or combine their selections or keyboard navigation. A toggle has its own native Tab stop when enabled and never joins rail navigation. |
| Mode state | The host supplies a non-null mode. Only a matching item is checked, even when disabled. An absent ID checks nothing without changing the host value; this fallback is not a neutral mode. A host update alone neither activates a tool nor moves focus. |
| Rail navigation | On entry, Tab reaches the checked enabled tool, or the first enabled tool without assigning a mode. While an enabled tool has focus, it is the sole Tab stop. Down/Right and Up/Left move focus and request the next or previous enabled mode, wrapping in rail order. Home/End go to the first/last enabled mode and request it. Focus entry alone does not activate. |
| Activation | Pointer, Enter and Space request the enabled mode even if already checked, or the opposite pressed state for an enabled toggle. Disabled controls stay named and visible but do not activate. |
| Feedback | The active mode uses the selected colour role. Checked, pressed, disabled and keyboard focus states remain distinguishable, including in forced colours. Names, state and shortcut metadata do not depend on hints. This does not declare formal accessibility conformance. |
| Hints | Hover or focus shows the tool name and any advertised shortcut. The hint stays open when entered by pointer; a focused hint takes priority within its rail. Escape dismisses visible hints without uncovering another hint in the same rail or reopening a dismissed hint until fresh focus or hover entry there. Only the rail with the visible focused hint may consume Escape, locally. No shared exclusive window capture; hover alone never takes Escape from the focused control. |

## Scenarios

```gherkin
Feature: Toolbar

  Scenario: Open the canonical reference
    Given I am browsing Design system components
    When I open Toolbar at /lab/ds/toolbar
    Then the MDX page shows a framed live mode rail and an independent pressed tool
    And the example includes an unavailable mode
    And the reference explains anatomy, states, keyboard operation, inputs, host responsibilities and consumed tokens with their source values
    And it distinguishes Toolbar from Actions, Choices and Instrument parts

  Scenario: Use separate mode groups on one surface
    Given Selection and Zoom are named rails on one toolbar
    Then a decorative line separates them without taking focus
    When I use arrows in either rail
    Then only that rail's selection changes
    And Tab moves normally between the rails

  Scenario: Use the rail and pressed tool independently
    Given the first enabled mode is focused, a disabled mode separates it from the last enabled mode, and the standalone tool is pressed
    When I press Down and then Right
    Then focus and selection skip the disabled mode and wrap to the first mode
    When I press End and then Home
    Then focus and selection reach the last and then the first enabled mode
    When I press Space on the checked tool
    Then the host receives another activation request for that mode without clearing it
    And the standalone tool stays pressed until I independently toggle it off

  Scenario: Leave after a host selection change
    Given an enabled rail tool has focus
    When the host selects another enabled mode without moving focus
    Then the checked state follows the host and the focused tool remains the sole Tab stop
    And Tab and Shift+Tab each leave the rail

  Scenario: Enter a rail with an unavailable mode
    Given the selected mode is absent or disabled and at least one tool is enabled
    When I Tab into the rail
    Then the first enabled tool takes focus without being checked or activating
    When the last enabled tool becomes disabled
    Then the named group still exposes its disabled radios without a Tab stop, navigation or activation
    When the host removes all tools
    Then the empty rail exposes no radiogroup, Tab stop, navigation or activation

  Scenario: Dismiss hints across rails with one keypress
    Given a focused tool in rail A and a hovered tool in rail B both show hints
    When I press Escape once
    Then both hints close, neither tool activates and focus and selection stay unchanged
    And only the focused hint on rail A can consume the key
    When I move the pointer away and back onto the tool in rail B
    Then rail B shows its hint again and rail A's hint stays closed

  Scenario: Keep Escape available to the workbench
    Given a hover-only hint is visible while the stage or an editor field has focus
    When I press Escape
    Then the hint closes and the focused control still performs its normal Escape action
```
