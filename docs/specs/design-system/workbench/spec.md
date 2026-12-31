---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-31T14:18:42Z"
verified: []
---

# Workbench

## Context

A designer needs to operate several parts of a tool together, such as a flight audition and a sound editor, or an encounter preview and its measurements. Workbench gives these activities their own working space inside the host. The [design system](../spec.md) provides Workbench alongside [Instrument](../instrument/spec.md), which centres on one activity with overlay controls.

## Blueprint

**Contract:** [Workbench](../../../../packages/design-system/src/Workbench.svelte), [WorkbenchSplit](../../../../packages/design-system/src/WorkbenchSplit.svelte) and [WorkbenchPane](../../../../packages/design-system/src/WorkbenchPane.svelte).

**Usage:** [/lab/ds/tools-and-publications/workbench](../../../../packages/design-system-docs/src/content/tools-and-publications/workbench.mdx).

The host supplies the bounds, tool state and arrangement of panes. Split axes and track sizes belong to the authored composition. The family has no drag-to-dock interaction or saved layout preferences. Pane surfaces, typography and controls follow the current [design system](../spec.md). A docked inspector uses the existing [Side sheet](../side-sheet/spec.md).

## Scenarios

```gherkin
Feature: Workbench

  Scenario: Fit an authored split inside the host
    Given a horizontal split contains a fixed-width pane and a vertical split with two proportional panes
    When the host changes size within the supported working range
    Then the fixed pane retains its width and the vertical split takes the remaining width
    And its panes divide the available height in their supplied proportions
    And each pane retains its current content and edits

  Scenario: Reserve only the space used by tool controls
    Given a workbench has a toolbar above its panes and a docked settings sheet beside its preview
    When I collapse the sheet
    Then the preview gains the released width and its current view is preserved
    And the toolbar and the other panes remain operable
    When the host supplies neither toolbar nor sheet
    Then the panes use the entire working area

  Scenario: Read a long result beside a live preview
    Given a scrolling pane has a title, actions and a footer beside a bare fill pane
    When I scroll through the results
    Then I can reach the last result inside its pane while the title, actions and footer stay available
    And the preview fills its pane without a header or footer
    And omitted pane controls reserve no space

  Scenario: Explore workbench compositions in the design system
    Given I open the executable Workbench guide
    When I operate its examples
    Then I can use an editor beside a peer activity
    And I can collapse a preview’s docked sheet above a results pane
    And I can inspect diagnostics arranged with nested horizontal and vertical splits
```
