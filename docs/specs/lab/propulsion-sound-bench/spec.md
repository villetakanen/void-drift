---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-15T12:09:50Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-15T12:10:18Z"
---

# Propulsion Sound Bench

## Context

A designer needs to hear whether a short correction, steady thrust, an
interrupted charge and a paid ignition read as different actions without flying
a mission. Isolating one source and replaying the same manoeuvre at the same
listening level lets the designer compare a sound edit without also changing
the flight input. The [flight sound report](../../../reports/2026-12-12-flight-sound-effects.md)
provides listening ideas, not approved sounds.

## Blueprint

The bench appears under **Tools** in the [Lab](../spec.md) index and Tray and uses
the [Lab workbench](../workbench/spec.md). At viewport widths of 1280 CSS pixels
and up, the bench opens silently with a visible source selector, tuning controls,
Reset, Audition and Stop. Only an explicit Audition action starts playback.

### Audition

Each run plays only the selected source. The bench offers repeatable input
sequences for the following cases. The source selector lists every Ion engine
from the [Parts catalog](../../game/parts/spec.md#architecture) by its catalog
name. Each is a separate source, and all use the same steady burn and cutoff
sequence.

| Source | Sequence and audible result |
| --- | --- |
| Stabilizers | Short powered corrections play as bursts, with no main-engine sound. |
| Each Ion engine | A powered burn sustains while the engine delivers thrust. At cutoff the sound releases even if the ship is still moving. |
| Plasma | Compare a charge interrupted before thrust with a charge held through powered thrust and then released. The interrupted run ends its charge cue without a thrust onset; the completed run enters the thrust sound only when the engine delivers thrust. |
| Fission | A paid ignition makes a discrete cue. A request during recovery produces no second ignition cue and no sustained thrust sound. |

Use [Ships](../../core/ships/spec.md#constraints) for stabilizer output,
[Parts](../../game/parts/spec.md#constraints) for continuous and charged engine
behaviour, and [Fission](../../game/fission-engine/spec.md) for paid ignition and
recovery. The bench owns the staged inputs and labels any experimental
substitutions; it does not change propulsion rules. Thrust cues follow delivered
output, not held input or ship speed. After output stops, the thrust sound may
play its release tail, then it stays silent through unpowered drift.

### Tuning and playback

Each source exposes at least one editable sound parameter with a labelled value
and units where applicable. The designer can hear an edit on the next audition
without reloading. Replay starts the same sequence from the same initial
conditions, with variation disabled for comparison. Reset cancels playback
and restores the selected source's baseline tuning without changing the selected
sequence or starting it again. Each Ion source keeps its own tuning when the
selection changes. Editing or resetting one Ion source leaves every other
source's tuning unchanged.

Starting another audition replaces the previous run, including any queued cues
and tails. Stop and leaving the bench silence active playback and cancel
scheduled cues so they cannot sound later.

Sound settings and playback belong to this bench instance. The bench does not
add production playback or game audio settings, and its baseline sounds are
not final recipes for play.

## Scenarios

```gherkin
Feature: Propulsion Sound Bench

  Scenario: Open at the Lab minimum width
    Given the Lab index is open at 1280 CSS pixels wide
    When the designer opens Propulsion Sound Bench from Tools
    Then source selection, tuning, Reset, Audition and Stop are visible
    And the bench makes no sound

  Scenario Outline: Release an Ion source while still moving
    Given the designer selects <source> by its catalog name and auditions the shared steady burn sequence
    When the drive cuts off and the ship coasts unpowered
    Then the thrust sound ends after its release tail while the ship is still moving

    Examples:
      | source      |
      | Light ion   |
      | Service ion |
      | Heavy ion   |

  Scenario: Reset one Ion source without changing another
    Given the designer has edited the tuning of Light ion and Service ion
    When the designer selects Light ion and resets it
    Then Light ion shows its baseline tuning
    When the designer selects Service ion again
    Then Service ion still shows its edited tuning

  Scenario: Compare a tuning edit with the baseline
    Given the designer has heard a source's baseline audition
    When the designer changes one sound parameter and auditions the same sequence at the same listening level
    Then the edit is audible without reloading and the input sequence is unchanged
    When the designer resets and auditions again
    Then the same sequence plays with the baseline tuning

  Scenario Outline: Cancel a run before its next cue
    Given an audition has an active sound and a later cue scheduled
    When the designer <action>
    Then the active sound is silenced and the later cue does not play

    Examples:
      | action                          |
      | selects Stop                    |
      | leaves for another Lab page     |
      | starts another audition         |
```
