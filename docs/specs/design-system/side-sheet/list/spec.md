---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-12T16:20:34Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-12T16:22:44Z"
---

# Side sheet list

## Context

A compact list lets people browse nearby items while keeping the current selection in view. Keyboard focus shows which row Enter will activate, even when several rows are selected.

## Blueprint

**Contract:** `packages/design-system/src/SideSheetList.svelte`

**Usage:** [/lab/ds/tools-and-publications/side-sheet-list](../../../../../packages/design-system-docs/src/content/tools-and-publications/side-sheet-list.mdx)

In a standard desktop [Side sheet](../spec.md), the section heading names the list. Compact rows fill the section’s content width and align with the heading. Each row’s visible label names the row. The host can supply distinct trailing text alongside the label.

The host supplies stable row IDs and zero, one or several selected IDs. While browsing, clicking an available row outside its rename control or pressing Enter on the focused available row reports its ID to the host exactly once. Unavailable rows cannot activate. Selection markers change only when the supplied selection changes. Each selected row keeps its subtle fill and edge accent under the distinct keyboard-focus and pointer-hover treatments. Hover follows the pointer within the list. Expose row selection and availability to assistive technology.

Heading actions have separate tab stops. The list has one tab stop when any row is available. The host can supply a Tab entry row ID. On entry, Tab focuses the first available row in this order: the supplied entry row, the last focused row, the first available selected row, then the first available row. Changing the entry ID preserves current focus. ArrowUp and ArrowDown move focus only, skip unavailable rows and stop at either end.

Rendering and selection updates preserve focus. If the focused row disappears or becomes unavailable, move focus to the first available selected row, or the first available row if needed. If none is available, the list has no tab stop. When focus is outside the list, updates never move it inside.

### Inline rename

The host can enable renaming per row. An editable, available row shows a pencil at its trailing edge on hover or keyboard focus. Its accessible name identifies the rename action and the row. Clicking the pencil or pressing F2 on the focused editable row starts editing without adding a Tab stop while browsing.

Only one row can be edited at a time. A focused text field replaces its label in place and selects the entire editable name. The name defaults to the row label. The host can supply a separate name when the displayed label includes other text. Trailing information and selection markers stay visible throughout the edit.

| Action in the field | Rename callback | Focus after editing |
| --- | --- | --- |
| Enter | Submit once | Edited row |
| Escape | Cancel without notifying the host | Edited row |
| Tab or Shift+Tab | Submit once | Next or previous Tab destination |
| Click elsewhere and leave the field | Submit once | Clicked destination follows its usual focus behavior |

Starting, submitting and canceling a rename never activate or select the edited row. On submission the host receives the stable row ID and proposed text. The host sets any naming limits, validates and persists the name, and supplies the resulting label.

## Scenarios

```gherkin
Feature: Side sheet list

  Scenario: Activate B before the host updates selection
    Given A is selected and focused and B is the next available row
    When I press ArrowDown and then Enter
    Then B has focus and the host receives B’s ID once
    And only A still has a selection marker
    When the host supplies B as the selection
    Then only B has a selection marker

  Scenario: Browse two selected rows
    Given A and B are selected and B has trailing text “Ready”
    When I focus A and hover over B
    Then A shows keyboard focus and B shows hover
    And both selection markers and B’s trailing text remain visible

  Scenario: Rename a focused row while another row stays selected
    Given only A is selected and editable row B has keyboard focus
    When I press F2, type “Hull” and press Enter
    Then the host receives one rename for B with the text “Hull” and no activation
    And B has focus and only A is selected

  Scenario: Cancel a pointer-initiated rename
    Given editable B displays “2. Hull” with editable name “Hull”
    When I click B’s pencil
    Then the field selects “Hull”
    When I type “Wing” and press Escape
    Then B shows “2. Hull” and has focus
    And the host receives neither a rename nor an activation

  Scenario: Click another row during a rename
    Given I am editing B’s name
    When I click available row C’s label
    Then the host receives one rename for B and one activation for C
    And focus moves to C
```
