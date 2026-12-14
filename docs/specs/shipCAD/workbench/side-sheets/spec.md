---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-11T15:50:29Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-11T16:01:31Z"
---

# ShipCAD side sheets

## Context

ShipCAD uses [side sheets](../../../design-system/side-sheet/spec.md) for controls and tools related to the current task and application context. They appear alongside the editor, grouped by purpose, so the current view stays visible while they are in use.

## Blueprint

The [ShipCAD workbench](../../spec.md) uses the Design System’s [Standard dock](../../../design-system/side-sheet/spec.md#standard) on the right of the stage. Options precedes Designs in the supplied dock order.

| Sheet | Content owner |
| --- | --- |
| **Options** | The workbench provides a slot. The current stage supplies its contents. For the ship editor, see [Tool options](../../editor/tool-options/spec.md). |
| **Designs** | [Designs](../../designs/spec.md) owns the design library’s contents and behavior. |
| **Stage** | The ship editor supplies [Stage](../../editor/backdrop/spec.md) controls. |

## Scenarios

```gherkin
Feature: ShipCAD side sheets

  Scenario: Supply the workbench sheets
    Given the ship editor is the current stage
    When the workbench supplies its sheets to the dock
    Then Options contains the active tool controls and Designs contains the design library
    And the Stage sheet exposes the stage settings independently of Options
```
