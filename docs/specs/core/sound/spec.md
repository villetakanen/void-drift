---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-15T19:39:49Z"
verified: []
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
including stabilizers. [Ion engines](ion-engines/spec.md) defines their voices;
[Hull resonance](hull-resonance/spec.md) defines the shared structural response.
Other propulsion, opponents, weapons, hits, world events and menus supply
neither a voice nor a contribution to that response.

### Architecture

Core owns the ship voice model, including per-device voices and the ship’s
shared structural response. Sound reads the same actual delivered output per
physical device and the same simulation events as other game systems, not a
sound-specific translation of flight state or a reconstruction from control
requests. The game mode selects the listening ship and perspective and governs
the lifetime of the flight session that sound follows.
Playback requires consent through [Options](../../game/options/spec.md), which
owns the meaning of the sound preferences, and any user activation the browser
requires.

### Constraints

- Disabled sound stays silent. When all sound is off, the game does no ship
  voice or structural response processing.
- Flight starts and continues without waiting for user activation of audio or
  recovery from an audio interruption. When playback becomes available, it uses
  current flight activity without replaying missed events or stacking duplicate
  voices or responses.
- Pausing, hiding the page, ending or leaving a flight, and restarting silence
  ship audio. Resuming or starting another run does not replay stale cues or
  layer new playback on top of old playback.
- Sound reads flight state without changing the simulation, input, simulation
  randomness, replay or ranking.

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

  Scenario: Audio is unavailable during flight
    Given flight audio is enabled but playback is unavailable
    When the pilot flies and releases an Ion burn before playback becomes available
    Then flight proceeds normally
    And playback does not play the missed burn when it becomes available
```
