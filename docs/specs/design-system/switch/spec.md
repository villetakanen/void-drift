---
title: "Switch"
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-24T15:52:45Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-24T16:51:11Z"
---

# Switch

## Context

Switch is a native HTML checkbox styled as an on/off switch. Production and Lab surfaces use it for an independent on/off setting. Checkboxes represent item inclusion or form selection.

## Blueprint

**Contract:** [`packages/design-system/src/Switch.svelte`](../../../../packages/design-system/src/Switch.svelte)

**Usage:** [/lab/ds/game-interface/choices](../../../../packages/design-system-docs/src/content/game-interface/choices.mdx)

### Architecture

[Design system](../spec.md) · [Tokens](../../../../packages/design-system/src/styles/tokens.css)

Run/Pause, Reset and Burst use command buttons. Held thrust and fitted-part selection keep their own interactions and pressed states where applicable.

- The native checkbox binds its boolean checked state to the host. A containing or associated label names it.
- A host can associate supporting copy with the switch as its accessible description.
- The host owns setting eligibility, persistence, surrounding layout and side effects,
  including fitting changes and configuration creation on activation.
- Switch has an 88×44px hit area, an 80×30px track and a cut marker displaying OFF or ON.
- Focus, hover, disabled and reduced-motion treatments use shared foundations.
- Switch role and settings persistence remain compatible with existing checkbox-based consumers.
- Consumer layouts accommodate the full shared control hit area at supported widths.
- The Lab guide shows described, off, on and disabled switches.

## Scenarios

```gherkin
Feature: Switch

  Scenario: Operate an independent setting
    Given Speed camera is off and its Switch has a label and a hint
    When I focus it and press Space
    Then its native checkbox is checked and its marker reads ON
      And its accessible name remains Speed camera
      And its hint remains the accessible description
      And keyboard focus is visible around the control

  Scenario: Inspect a disabled setting
    Given the host disables a checked Switch
    When I try to activate it or tab to it
    Then the checkbox stays checked and keyboard focus skips it

  Scenario: Preserve enabling side effects
    Given energy analysis is disabled in a Motion instrument
    When I enable its Switch
    Then its validated analysis configuration is created
      And disabling it removes that configuration without changing motion settings

  Scenario: Try a Choices guide example
    Given I have saved settings and a saved ship build
    When I change a switch in the guide
    Then only the example changes
      And my saved settings and build retain their values
```
