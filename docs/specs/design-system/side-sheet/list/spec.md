---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-12T13:58:14Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-12T14:32:33Z"
---

# Side sheet list

## Context

A compact list lets people browse nearby items while keeping the current selection in view. Keyboard focus shows which row Enter will activate, even when several rows are selected.

## Blueprint

**Contract:** `packages/design-system/src/SideSheetList.svelte`

**Usage:** [/lab/ds/side-sheet-list](../../../../../packages/design-system-docs/src/content/side-sheet-list.mdx)

In a standard desktop [Side sheet](../spec.md), the section heading names the list. Compact rows fill the section’s content width and align with the heading. Each row’s visible label names the row. The host can supply distinct trailing text alongside the label.

The host supplies stable row IDs and zero, one or several selected IDs. Clicking anywhere on an available row or pressing Enter on the focused available row reports its ID to the host exactly once. Unavailable rows cannot activate. Selection markers change only when the supplied selection changes. Each selected row keeps its subtle fill and edge accent under the distinct keyboard-focus and pointer-hover treatments. Hover follows the pointer within the list. Expose row selection and availability to assistive technology.

Heading actions have separate tab stops. The list has one tab stop when any row is available. The host can supply a Tab entry row ID. On entry, Tab focuses the first available row in this order: the supplied entry row, the last focused row, the first available selected row, then the first available row. Changing the entry ID preserves current focus. ArrowUp and ArrowDown move focus only, skip unavailable rows and stop at either end.

Rendering and selection updates preserve focus. If the focused row disappears or becomes unavailable, move focus to the first available selected row, or the first available row if needed. If none is available, the list has no tab stop. When focus is outside the list, updates never move it inside.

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
```
