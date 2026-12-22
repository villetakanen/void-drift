---
title: "Switch"
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-21T21:23:43Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-21T21:24:51Z"
---

# Switch

## Context

Switch is a native HTML checkbox styled as an on/off switch. Activating it changes the setting immediately.

## Blueprint

**Contract:** [`packages/design-system/src/Switch.svelte`](../../../../packages/design-system/src/Switch.svelte)

**Usage:** [/lab/ds/choices](../../../../packages/design-system-docs/src/content/choices.mdx)

### Architecture

[Design system](../spec.md) · [Tokens](../../../../packages/design-system/src/styles/tokens.css)

Run/Pause, Reset and Burst use command buttons. Held thrust and fitted-part selection keep their own interactions and pressed states where applicable.

- The native checkbox binds its boolean checked state to the host. A containing or associated label names it.
- The shared setting row associates its visible label and optional hint with the switch.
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
    Given Speed camera is off and its label names a Switch
    When I focus it and press Space
    Then its native checkbox is checked and its marker reads ON
      And its accessible name remains Speed camera
      And its hint remains the accessible description
      And keyboard focus is visible around the control

  Scenario: Read the switch on each host surface
    Given a switch on the void, a console or the Options surface
    When I compare its OFF and ON states
    Then I can distinguish the track from its surroundings from end to end in both states

  Scenario: Inspect a setting the host forces on
    Given the host keeps a disabled switch checked
    When I tab past it and try to activate it with the pointer
    Then focus skips it and the ON marker stays readable
      And the switch gives no hover feedback and the setting stays on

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
