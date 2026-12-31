---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-31T14:20:26Z"
verified: []
---

# Ship Sound Bench

## Context

A designer can hear how machinery and hull sound change during the same flight manoeuvre by editing and comparing two mixes while watching the ship.

## Blueprint

The [Lab](../spec.md) hosts the tool at `/lab/ship-sound` inside LabLayout. The [Workbench](../../design-system/workbench/spec.md) presents the flight audition and sound editor as peer panes.

## Scenarios

```gherkin
Feature: Ship Sound Bench

  Scenario: Compare two mixes in flight
    Given my selected fitting is flying a burn with mix A
    When I copy A to B and select B in the sound editor
    Then B has A's machinery and hull settings
    When I edit B's settings and switch back to A
    Then I hear A's original mix as the same burn continues without restarting
    And the flight audition stays visible throughout the comparison
    And I can replay the burn or hold thrust manually with the selected mix

  Scenario: Listen to one outlet
    Given the flight audition has several sounding outlets
    When I select one outlet under Listen to
    Then I hear only that outlet
```
