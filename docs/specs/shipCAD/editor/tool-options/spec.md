---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-06T12:27:52Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-06T12:50:42Z"
---

# Tool options

## Context

The controls needed in the ship editor depend on the active tool.

## Blueprint

The [editor](../spec.md) fills the workbench’s [Options slot](../../workbench/side-sheets/spec.md) with content from the active tool. Switching tools replaces that content.

## Scenarios

```gherkin
Feature: Tool options

  Scenario: Switch selection tools
    Given Options shows the Select Node controls
    When Select Surface becomes active
    Then Options shows the Select Surface controls in their place
```
