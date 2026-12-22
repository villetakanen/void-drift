---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-22T07:08:25Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-22T07:26:49Z"
---

# Workbench fields

## Context

Lab authors use the [design system](../spec.md) to present tool settings consistently. A number field lets an operator enter an exact measurement, while a [ring slider](../ring-slider/spec.md) lets them adjust a value along a bounded range. A select offers the choices supported by the tool.

## Blueprint

Shared native CSS applies only within an explicit workbench field scope. HTML labels, number inputs and selects provide names and native input behaviour. Static labels, hints and field presentation require no client component. The host owns units, bounds, defaults, validation and when an edit takes effect. Player controls and Field Guide prose stay outside the scope.

## Scenarios

```gherkin
Feature: Workbench fields

  Scenario: Use the Workbench guide
    Given a tool author opens the Workbench MDX guide
    When they inspect the exact-entry and choice examples
    Then they see minimal HTML for a labelled number input and select
    And the examples show how to associate units, hints and invalid-value explanations with their fields
    And the guide explains when to use a bounded ring slider

  Scenario: Operate fields with the keyboard
    Given a bench contains enabled and disabled fields
    When an operator tabs through the bench
    Then keyboard focus is visible on each enabled field in turn
    And native keyboard entry and option selection work
    And disabled fields cannot receive keyboard focus or edits

  Scenario: Understand an invalid entry
    Given a host marks a number invalid
    When an operator inspects the field
    Then explanatory text associated with the field describes the problem

  Scenario: Stage starting values in Sun Flight
    Given a flight is running
    When an operator edits Start distance or Starting energy
    Then the live flight continues with its existing state
    And Reset starts a flight using the edited starting values

  Scenario: Select a Render model setting
    Given the Render model preview is running
    When an operator changes the picture sample, a layer blend or a presentation filter
    Then the preview displays the selected sample or applies the selection to the corresponding layer without reloading

  Scenario: Inspect fields without editing
    Given the guide or either bench is displayed at 1280 or 1600 CSS pixels wide
    When an operator opens the guide, focuses a field or resizes between those widths
    Then labels, units and values remain visible
    And no field edit is committed

  Scenario: Mix native fields with shared controls
    Given a tool displays a Switch, SegmentedControl and RingSlider alongside its native fields
    When the tool enables the workbench field scope
    Then each shared control retains its geometry, focus treatment and appearance
```
