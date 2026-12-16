---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-16T07:39:28Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-16T07:43:39Z"
---

# Ion engines

## Context

From the pilot’s seat, a burn should sound like machinery under load, not a comic effect or a musical cue. A shared Ion sound lets the pilot recognise the same propulsion family in a tiny stabilizer and a Heavy ion while hearing the difference in their strength. The cutoff tells the pilot when the device stops working, even while the hull still vibrates. See [Sound direction](../../../../DESIGN.md#sound-direction).

**Audition reference only, not approved gameplay tuning:** Electrical 30, Exhaust 45, Motor 100, Tonal 28. Electrical settings: Density 65, Cluster size 50, Sharpness 70, Energy 50, Irregularity 65.

## Blueprint

### Architecture

Core provides a shared gameplay sound generator under the [Ship voice model](../spec.md). Tiny ion stabilizers and the Service ion, Light ion and Heavy ion use the same recipe, with a separate voice for each physical device. Scale each voice’s weight and presence by the device’s physical strength. The [catalog’s ion strength](../../../../../packages/mode-a/src/lib/schemas/loadout.ts) for fitted engines and the [stabilizer strength](../../../../../packages/mode-a/src/lib/schemas/ion.ts) for stabilizer outlets identify the physical data to use, not modules for Core to import. At comparable fractions of delivered output, stabilizers sound fine and light, while stronger drives have progressively more body.

Give every physical engine mount or stabilizer outlet its own repeatable texture. The same device under the same output sequence retains its character; two identical parts on separate mounts do not produce synchronized copies, even if they share a command.

### Constraints

| Component | Audible character |
| --- | --- |
| Electrical | Discrete, irregular clusters of rattling static electricity with quiet gaps between clusters. Never a continuous radio hiss, even at full output. |
| Exhaust | The rush of pressurised exhaust. |
| Motor | The weight of an electromagnetic motor under load. |
| Tonal | A restrained tone that supports the machinery without becoming a melody or a synthesizer sweep. |

Follow the [actual output of each physical outlet](../../ships/spec.md#constraints), not the control command or ship speed. During active playback, the machinery voice starts with delivered output, follows its changes and cuts off when delivery stops. A device with no delivered output does not start a voice. When playback starts or resumes partway through a burn, the voice reflects current delivery without replaying its missed onset or discharges. The [ship voice model](../spec.md#constraints) governs those playback boundaries. The cutoff stays audible independently of [Hull resonance](../hull-resonance/spec.md), which can continue after the device stops.

Keep the sum of Ion components and devices bounded at a comfortable listening level. Simultaneous burns and coincident discharges must not clip or produce jarring level spikes.

## Scenarios

```gherkin
Feature: Ion engines

  Scenario: Held thrust without delivery
    Given a Light ion is delivering thrust and sounding
    When power runs out while the pilot still holds thrust and the ship coasts
    Then its machinery voice cuts off when delivery stops
    And it stays silent until that outlet delivers output again

  Scenario: Stabilizers fire during spin braking
    Given sound playback is active and a ship with non-Ion main engines is still turning
    When powered stabilizer outlets brake the spin after the pilot releases the controls
    Then each firing outlet sounds with the light character of a small Ion device
    And the correction excites the shared hull response
    And no main-engine voice starts

  Scenario: Identical engines share a command
    Given two identical Light ion engines occupy separate mounts
    When both deliver output together and the same output sequence repeats
    Then each mount repeats its own texture without mirroring the other mount’s discharges
    And their summed voice stays comfortable without clipping or jarring spikes

  Scenario: A hard burn ends while the hull still vibrates
    Given a Heavy ion is delivering output and the hull is resonating
    When the engine reaches full output
    Then quiet gaps still separate the engine’s electrical clusters
    When that engine stops delivering output
    Then its machinery voice cuts off while the hull can continue to resonate
```
