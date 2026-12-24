---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-14T07:01:30Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-14T07:15:13Z"
---

# Viewport notice

## Context

The [design principle](../../../DESIGN.md#principles) separates room to enjoy
flight from the invitation to discover Void Drift. A visitor arriving without
enough room needs a welcome and somewhere to go. Someone whose screen is
interrupted needs a way back to what they were doing, without being sent away.

## Blueprint

**Contract:** `packages/design-system/src/ViewportNotice.svelte`

**Usage:** [/lab/ds/game-interface/viewport-notice](../../../../packages/design-system-docs/src/content/game-interface/viewport-notice.mdx)

| Presentation | What the notice communicates and offers |
| --- | --- |
| Welcome | Give a warm, recognisably Void Drift welcome rather than an error. Explain how to experience flight as intended and show the discovery links supplied by the caller. |
| Interruption | Explain the loss of space and give concise, actionable guidance to resize or rotate as appropriate. When rotation alone is insufficient, offer another remedy. Omit discovery links that could take the player away from ongoing work. Say flight is paused only when it is. |

Use the [Design system](../spec.md) for identity and [Actions](../actions/spec.md)
for navigation. In either presentation, keep the message readable and available
to assistive technology. Welcome is ordinary navigable content: links have
meaningful names and remain usable with keyboard and touch. When Interruption
appears, make the change perceivable to assistive technology and keep keyboard
focus out of the unavailable interface.

### Architecture

The caller chooses the presentation and supplies the applicable guidance,
actual pause state and, for Welcome, discovery destinations. The notice presents
that information; it does not measure space, infer device type or pause or
resume flight. The caller manages the surrounding interface and focus handoff
when the notice appears or clears.

[Flight suitability](../../core/flight-suitability/spec.md) defines the shared
assessment. [Game Screen](../../game/game-screen/spec.md) defines Mode A coverage,
discovery destinations and recovery. [Web](../../web/spec.md) provides document
containment and mounts routes.

## Scenarios

```gherkin
Feature: Viewport notice

  Scenario: Discover Void Drift from Welcome
    Given the caller presents Welcome with discovery destinations
    When a visitor opens it with too little room to fly
    Then they find a branded welcome and guidance on how to experience flight
    And they can identify and follow the supplied links using a keyboard or touch

  Scenario: Recover from an interruption without a paused flight
    Given the caller presents Interruption while no flight is paused
    And rotating alone would still leave too little room
    When the notice appears
    Then it makes the interruption perceivable to assistive technology
    And it offers a remedy other than rotation
    And it shows neither discovery links nor a claim that flight is paused
    And keyboard focus cannot reach the unavailable interface
```
