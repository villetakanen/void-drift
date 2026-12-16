---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-16T07:39:28Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-16T07:43:39Z"
---

# Ship voice model

## Context

The pilot needs to hear when thrust cuts off and how hard the ship has been
working, even when the camera pulls back. The [sound direction](../../../DESIGN.md#sound-direction)
separates the sound of machinery working now from the structural response that
carries recent work aboard the ship.

## Blueprint

In single-player [gameplay](../../game/spec.md), the listener sits at the pilot’s
seat aboard the player’s ship. Camera tracking and zoom leave that listening
perspective unchanged.

Each supported physical device has its own immediate voice, even when several
devices share a command. One structural response belongs to the ship, not one
tail per device. It carries the combined recent work of supported devices as
they start and stop, without masking the cutoff of an individual voice.

The only sound sources in scope are the player’s own Ion-family engines,
including stabilizers even on builds without an Ion main engine. [Ion engines](ion-engines/spec.md)
defines their voices; [Hull resonance](hull-resonance/spec.md) defines the shared
structural response. Other propulsion, opponents, weapons, hits, world events
and menus supply neither a voice nor a contribution to that response.

### Architecture

Core owns per-outlet voices and the ship’s shared structural response, independent
of where the simulation runs. Core does not depend on Mode A or Web. Sound reads
the actual delivered output per physical outlet and the same simulation events
as other game systems. It does not infer delivery from input, ship speed or
plume pixels. The game mode selects the listening ship and perspective and owns
the flight session lifetime.

### Constraints

- [Options](../../game/options/spec.md) owns consent. With **Sound (experimental)**
  Off, gameplay is silent and does no voice or structural response processing.
  Switching Off stops active voices and clears pending cues and residual vibration.
  On enables both components; playback also requires any browser activation.
- Pausing, hiding the page, losing playback, ending or leaving a flight, and
  restarting silence ship audio. On resume, re-enable or playback recovery,
  use only current delivered output and new events. Do not restore prior hull
  vibration, replay missed cues, or stack playback from earlier in the flight or
  from another run.
- Flight starts, continues and ends without waiting for audio activation or
  recovery. Audio never changes input, physics, simulation randomness, replay,
  ranking or scores.

## Scenarios

```gherkin
Feature: Ship voice model

  Scenario: Listen from the pilot’s seat
    Given the player’s Ion engines are delivering steady thrust with flight audio enabled
    When the camera pulls back without a change in engine output
    Then the engines and ship response still sound as heard aboard the ship
    And the camera movement does not attenuate them

  Scenario: Another ship burns nearby
    Given the player’s Ion devices are idle and the ship response has settled
    And flight audio is enabled
    When a nearby opponent delivers Ion thrust
    Then the pilot hears neither a new voice nor a structural response

  Scenario: Restart during a response
    Given a ship response is still audible after an Ion burn
    When the player restarts the flight
    Then the old response falls silent
    And it does not play over the new run

  Scenario: Disable and re-enable sound during a burn
    Given an Ion outlet is delivering thrust and the hull is resonating
    When gameplay sound switches Off
    Then the machinery and hull fall silent and neither is processed
    When gameplay sound switches On while the same outlet is still delivering thrust and playback is available
    Then its voice reflects the current delivery
    And the hull builds from current delivery without restoring the old vibration
    And no missed cue plays

  Scenario: Resume with no Ion delivery
    Given the hull is still settling after an Ion burn
    When the pilot pauses and then resumes with no Ion outlet delivering output
    Then no old hull response or machinery cue plays

  Scenario: Audio is unavailable during flight
    Given flight audio is enabled but playback is unavailable
    When the pilot flies and releases an Ion burn before playback becomes available
    Then flight proceeds normally
    And playback does not play the missed burn when it becomes available
```
