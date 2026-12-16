---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-16T07:39:28Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-16T07:43:39Z"
---

# Hull resonance

## Context

From the pilot’s seat, the engine tells you when thrust cuts off; the settling
chassis tells you how hard the ship was working. The [ship voice model](../spec.md)
separates those cues so the ship can sound like one machine under load without
making a finished burn sound as though it is still delivering thrust.

## Blueprint

In flight, the player’s chassis carries one shared history of recent loads
and impulses. Only delivered output from the player’s Ion engines, including
Ion stabilizers, excites this response. A command that delivers no output adds
nothing. Non-Ion propulsion, other ships, incoming damage and other events do
not excite it. The response neither tracks nor changes hit points.

Sustained load builds a low rumble up to a limit. A sudden impulse renews a
metallic ring. The rumble and ring decay independently when no longer driven,
with the rattle of vibrating material as the chassis settles. The sound reads
as vibration in the ship’s structure, not as a musical cue.

During uninterrupted playback, new loads and impulses add to what remains of
their respective responses. Changing which engines deliver thrust does not
reset either response or start a separate hull tail. At the [ship voice model’s
playback boundaries](../spec.md#constraints), the response starts again from
silence and builds only from current load and new impulses. The [Ion engine
cutoff](../ion-engines/spec.md) remains audible when delivery ends, even while
the hull is still settling.

## Scenarios

```gherkin
Feature: Hull resonance

  Scenario: Hold a delivered load through the rumble limit
    Given the player's hull is quiet
    When an Ion engine sustains a delivered load long enough for the rumble to reach its limit
    Then the low rumble builds but does not keep growing at that load
    When the engine stops delivering thrust and no other Ion outlet is working
    Then the pilot hears the thrust cutoff before the hull rumble and rattle fade

  Scenario: A request without delivery leaves the hull settling
    Given the hull is still settling after an Ion burn
    When an engine is commanded but delivers no output and no other Ion outlet fires
    Then the existing hull sound continues to fade without a new swell or strike

  Scenario: A different engine takes over during settling
    Given one Ion engine has cut off and the hull rumble is still audible below its limit
    When a different Ion engine begins delivering a sustained load
    Then the low rumble builds from what remains instead of starting from silence

  Scenario: A stabilizer strikes a hull that is still settling
    Given a main Ion burn has ended and its low rumble is still audible
    When an Ion stabilizer delivers a sharp correction
    Then the pilot hears a metallic strike without losing the remaining rumble
    When a second sharp correction arrives before the ring has faded
    Then the new strike adds to the ring still sounding

  Scenario: An interrupted burn cannot leave a hull tail
    Given rumble and ring are audible during an Ion burn
    When the player switches sound Off and the burn ends
    And sound returns with no Ion outlet delivering output
    Then the hull stays quiet until new Ion delivery excites it
```
