---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-03T12:16:40Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-12T15:23:29Z"
---

# Toolbar

## Context

A view can need many tools available at once without letting the controls take over the space used for the work itself. A toolbar keeps those tools together in a compact, predictable place. Use it when the view needs that density, not simply to make a group of controls smaller.

## Blueprint

**Contract:** `packages/design-system/src/Toolbar.svelte`, `packages/design-system/src/ToolRail.svelte`, `packages/design-system/src/ToolToggleRail.svelte`, `packages/design-system/src/ToolToggle.svelte`, `packages/design-system/src/ToolButton.svelte`

**Usage:** [/lab/ds/tools-and-publications/toolbar](../../../../packages/design-system-docs/src/content/tools-and-publications/toolbar.mdx)

A **ToolRail** selects one editing mode. A **ToolToggleRail** holds tools that turn on or off independently, any number on at once. A **ToolToggle** turns one tool on or off outside a rail, near the work it affects. A **ToolButton** runs one command each time it is activated and holds no state. The [Design system](../spec.md) shares the controls, not the workbench workflow.

### Architecture

| Part | Location | Responsibility |
| --- | --- | --- |
| Grouped surface | [`Toolbar.svelte`](../../../../packages/design-system/src/Toolbar.svelte) | Labelled visual wrapper for ordered, nonempty rails of either kind, with decorative separators between them. |
| Mode rail | [`ToolRail.svelte`](../../../../packages/design-system/src/ToolRail.svelte) | Named vertical radio group, exclusive checked state, local focus and keyboard navigation, and tool hints. |
| Toggle rail | [`ToolToggleRail.svelte`](../../../../packages/design-system/src/ToolToggleRail.svelte) | Named vertical group of native `aria-pressed` buttons, local focus movement and tool hints. Takes the mode rail's item shape and icon snippet, the on IDs as `pressed`, and reports `onToggle(id, nextPressed)`. Exposes `containsFocus()` to the host. |
| Pressed tool | [`ToolToggle.svelte`](../../../../packages/design-system/src/ToolToggle.svelte) | Standalone native button with a stable accessible name and host-supplied `aria-pressed` state. |
| Command button | `ToolButton.svelte` in `packages/design-system/src/` | Standalone native button with a stable accessible name, a host-supplied unavailable state and an activation request to the host. It has no `aria-pressed` or checked state. |
| Workbench | For example, [ShipCAD selection tools](../../shipCAD/selection/tools/spec.md) | Supplies names, icons, availability and state. Owns placement, tool effects, focus handoff outside the controls and shortcut bindings. A shortcut on a tool advertises the key; it does not bind it. |
| Canonical reference | [`toolbar.mdx`](../../../../packages/design-system-docs/src/content/tools-and-publications/toolbar.mdx), served at `/lab/ds/tools-and-publications/toolbar` | Demonstrates the real controls in the shared documentation layout and explains how to compose them. Its collection metadata follows the [Design system](../spec.md#architecture) source-file and contract reference rule. |

The docs package consumes the runtime controls. No control depends on docs, the Astro shell, ShipCAD or the game. Docs and their live examples stay out of the player entry under the [workspace boundary](../../../ARCHITECTURE.md#workspace-structure).

### Constraints

| Boundary | Rule |
| --- | --- |
| Density | Rail targets are 28 × 28 CSS px. Pressed tools and command buttons are at least 24 CSS px on both axes. This pattern is for dense workbenches and their demonstrations under the [developer-facing application guidance](../../../DESIGN.md#developer-facing-applications). It does not change the [Actions](../actions/spec.md) minimum, replace [SegmentedControl](../segmented-control/spec.md) or [Switch](../switch/spec.md), or extend compact targets to player controls. |
| Composition | A mode rail contains only named mode radios and a toggle rail only named toggles: neither holds the other's items, commands or nested groups. A toolbar may place separate named rails of either kind on one surface, separated only between nonempty rails; it does not create an ARIA toolbar or combine their state or keyboard navigation. A standalone toggle has its own native Tab stop when enabled and never joins rail navigation. A command button is likewise standalone: it is its own native Tab stop and sits in neither rail kind. A host may place several command buttons together in a group it names, including a [command bar](command-bar/spec.md); the group adds no shared state or arrow-key navigation. |
| Mode state | The host supplies a non-null mode. Only a matching item is checked, even when disabled. An absent ID checks nothing without changing the host value; this fallback is not a neutral mode. A host update alone neither activates a tool nor moves focus. |
| Toggle state | The host supplies the on IDs: none, some or all. An item is on only when its ID is listed, even when disabled; a listed ID without an item turns nothing on. Being on is not a selection. A host update alone neither requests a change nor moves focus. |
| Mode rail navigation | On entry, Tab reaches the checked enabled tool, or the first enabled tool without assigning a mode. While an enabled tool has focus, it is the sole Tab stop. Down/Right and Up/Left move focus and request the next or previous enabled mode, wrapping in rail order. Home/End go to the first/last enabled mode and request it. Focus entry alone does not activate. |
| Toggle rail navigation | Every enabled toggle is its own Tab stop in rail order. Down/Right and Up/Left also move focus to the next or previous enabled toggle, wrapping; Home/End go to the first/last. Moving focus never toggles. |
| Activation | Pointer, Enter and Space request the enabled mode even if already checked, or the opposite pressed state for an enabled toggle, standalone or in a rail, leaving other toggles unchanged. Disabled controls stay named and visible but do not activate. |
| Command button | Pointer, Enter and Space each request the command once from the host; the button never appears checked, pressed or selected afterwards. An unavailable command button stays named and visible and requests nothing. One that becomes unavailable while focused keeps focus and requests nothing; otherwise an unavailable button is not a Tab stop. Hover, held, unavailable and keyboard focus states remain distinguishable. |
| Feedback | The active mode uses the selected colour role, which marks the one selection in a rail; an on toggle never uses it. Checked, pressed, hovered, disabled and keyboard focus states remain distinguishable. Names, state and shortcut metadata do not depend on hints. Roles, names and keyboard operation are behaviour of the controls; they target no accessibility standard or assistive technology, forced colours included, under the [developer-tool scope](../../../DESIGN.md#developer-facing-applications). |
| Toggle rail appearance | Off matches an unchecked mode tool, hover included: a muted icon, then the hover tint plate and a `--color-text` icon. On uses the checked mode tool's plate shape, `--cut-size-sm` cuts top-left and bottom-right, filled with the highest elevation `--color-elev-3` under a `--color-text` icon; hover layers the hover tint over it. Because that plate alone sits too close to a hovered off toggle, on also carries an edge mark: bracket marks `--bracket-width` thick at the plate's two square corners, top-right and bottom-left. The mark, not luminance alone, tells on from a hovered off toggle: an off toggle never shows it, hovered or not, and it never uses the selected colour role. A disabled on toggle keeps its plate and mark at the disabled opacity. Rail width and appearance inside a toolbar match the mode rail. |
| Hints | In either rail kind, hover or focus shows the tool name and any advertised shortcut. The hint stays open when entered by pointer; a focused hint takes priority within its rail. Escape dismisses visible hints without uncovering another hint in the same rail or reopening a dismissed hint until fresh focus or hover entry there. Only the rail with the visible focused hint may consume Escape, locally. No shared exclusive window capture; hover alone never takes Escape from the focused control. |

## Scenarios

```gherkin
Feature: Toolbar

  Scenario: Open the canonical reference
    Given I am browsing Design system components
    When I open Toolbar at /lab/ds/tools-and-publications/toolbar
    Then the MDX page shows a framed live mode rail and an independent pressed tool
    And the example includes an unavailable mode
    And the reference explains anatomy, states, keyboard operation, inputs, host responsibilities and consumed tokens with their source values
    And it distinguishes Toolbar from Actions, Choices and Instrument parts

  Scenario: Use separate rails on one surface
    Given Selection is a mode rail and Zoom previews is a toggle rail on one toolbar
    Then a decorative line separates them without taking focus
    When I use arrows in the Selection rail
    Then only that rail's selection changes
    When I use arrows in the Zoom previews rail
    Then only focus moves, within that rail
    And Tab moves normally between the rails

  Scenario: Turn on several tools in a toggle rail
    Given a toggle rail offers 1x, 2x, 4x, 8x and 16x with only 2x on
    When I activate 8x
    Then the host receives a request to turn 8x on and nothing else changes
    And once the host agrees, 2x and 8x are both on without the selected colour
    When I activate 2x
    Then the host receives a request to turn 2x off

  Scenario: Move through a toggle rail by keyboard
    Given 1x has focus, 2x is disabled and on, and 16x is the last toggle
    When I press Tab
    Then focus skips 2x and reaches 4x
    When I press Up twice
    Then focus reaches 1x and then wraps to 16x without toggling anything
    When I press Home and then Space
    Then focus reaches 1x and the host receives a request for its opposite state
    And 2x stays on, named and visible, and cannot be activated

  Scenario: Use the rail and pressed tool independently
    Given the first enabled mode is focused, a disabled mode separates it from the last enabled mode, and the standalone tool is pressed
    When I press Down and then Right
    Then focus and selection skip the disabled mode and wrap to the first mode
    When I press End and then Home
    Then focus and selection reach the last and then the first enabled mode
    When I press Space on the checked tool
    Then the host receives another activation request for that mode without clearing it
    And the standalone tool stays pressed until I independently toggle it off

  Scenario: Run commands from command buttons
    Given a host group holds the command buttons Zoom out and Zoom in, both available
    When I focus Zoom in and press Enter and then Space
    Then the host receives two requests for Zoom in and the button shows no pressed or checked state
    When the host makes Zoom in unavailable while it has focus
    Then Zoom in stays named, visible and focused, and Enter requests nothing
    When I press Shift+Tab and then Tab
    Then focus moves to Zoom out and then past the unavailable Zoom in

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
