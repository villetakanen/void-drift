---
title: "DeckFlap"
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-24T15:52:45Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-24T16:51:11Z"
---

# DeckFlap

## Context

On the flight deck, Pause opens the pause dialog. Weapons shows whether automatic fire is on or off and lets the pilot switch it when available. In a low-energy emergency, the same pane displays the warning.

## Blueprint

**Contract:** [`packages/design-system/src/DeckFlap.svelte`](../../../../packages/design-system/src/DeckFlap.svelte)

**Usage:** [/lab/ds/game-interface/flight-controls](../../../../packages/design-system-docs/src/content/game-interface/flight-controls.mdx)

### Architecture

[Design system](../spec.md) owns shared focus and reduced-motion treatments.

[Game Screen](../../game/game-screen/spec.md) owns deck fit, touch size and the choice of state. DeckFlap owns geometry, token mixes and stripe spacing. It renders each operable flap as an HTML button and each passive readout as text.

| State | Marking | Glass treatment |
| --- | --- | --- |
| Pause | `PAUSE` | Surface glass without an outline or stripes |
| Auto (operable or passive) | `WEAPONS / AUTO` | Surface glass, Surface outline, Hull stripes |
| Off | `WEAPONS / OFF` | Dimmer Surface glass, heavier Text outline and Text stripes |
| Emergency | `EMERGENCY / LOW ENERGY` | Warning glass and outline, with stripes angled opposite Auto and Off |

## Scenarios

```gherkin
Feature: DeckFlap

  Scenario: Compare the production flaps
    Given the flight-controls example is open without a flight simulation or editor
    When I compare Pause with each Weapons state
    Then the mirrored panes follow the turn-pad angles with a clear gap above each pad
    And their uppercase pad-style markings stay level
    And each state shows the marking and glass treatment in the table
    And only operable Weapons flaps show the upward arrow (⇧) paired with SHIFT

  Scenario: Recognise which flaps accept input
    Given the example shows operable flaps and passive readouts
    When I move keyboard focus through the flaps
    Then each button shows visible focus and the readouts are skipped
    When I hover over or press a flap
    Then only the buttons show feedback
```
