---
generated:
  by: "openai-codex/gpt-6"
  at: "2026-12-12T15:00:31Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-12T15:23:29Z"
---

# Command bar

## Context

A row of icons keeps commands close to the work they affect while leaving room for the work itself. The same bar can sit above a list or preview, or elsewhere on a local work surface in a [desktop developer application](../../../../DESIGN.md#developer-facing-applications).

## Blueprint

**Contract:** `packages/design-system/src/CommandBar.svelte`

**Usage:** [/lab/ds/tools-and-publications/command-bar](../../../../../packages/design-system-docs/src/content/tools-and-publications/command-bar.mdx)

The host names the group, places it and supplies the commands in display order. Each command has an icon, a stable name, an availability flag and an action. The bar can run commands on a surface with no list or selection.

The host supplies enough width for every command. The shared bar lays out the buttons at the leading edge in the supplied order, in one horizontal row without wrapping or an overflow menu. Centre each 16 × 16 CSS px icon in a 24 × 24 CSS px target. At rest the targets share one quiet, continuous surface without individual button borders or visible labels.

Each item follows the [Toolbar command button rules](../spec.md#constraints) for activation, Tab order, focus retention and interaction feedback. Unavailable commands stay dimmed in place. Hover or focus reveals the command name. The bar coordinates hints across its buttons using the Toolbar rules for focus priority, pointer entry into the hint and local Escape dismissal.

## Scenarios

```gherkin
Feature: Command bar

  Scenario: Run a command above an empty list
    Given a list has no entries and its bar shows Add, Rename and Remove in that order
    And only Add is available
    When I Tab to Add
    Then its hint shows Add
    When I press Enter
    Then the host receives one Add request
    And Add has no persistent pressed state

  Scenario: Dismiss a hint while hovering another command
    Given Add has focus
    When I hover over Rename
    Then only the Add hint is visible
    When I press Escape
    Then the Add hint closes and neither command runs
    And both hints stay closed until fresh focus or pointer entry

  Scenario: Lose availability while focused
    Given Rename has focus between Add and Remove
    When the host makes Rename unavailable
    Then its icon dims in the same position and Rename keeps focus
    When I press Space and then Tab
    Then the host receives no Rename request and focus moves to the available Remove command
```
