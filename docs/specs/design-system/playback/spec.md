---
generated:
  by: "openai-codex/gpt-6"
  at: "2026-12-29T19:47:28Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-29T19:52:03Z"
---

# Playback

## Context

Playback is a composite control for navigating and inspecting time-based activity.

It combines a timeline, elapsed time and optional transport controls. Additional visualisations, such as a burn graph, can share the timeline to show what happens at each instant.

Playback provides a common way to inspect both running simulations and recorded data, regardless of how the underlying activity produces its samples.

## Blueprint

**Contract:** [Playback](../../../../packages/design-system/src/Playback.svelte)

**Usage:** [/lab/ds/tools-and-publications/playback](../../../../packages/design-system-docs/src/content/tools-and-publications/playback.mdx)

### Architecture

| Part | Role |
| --- | --- |
| Timeline and elapsed time | Show the selected tick and its time. The timeline fills the remaining width. |
| Play/Pause (optional) | Uses the standard [cut button](../actions/spec.md) to start and pause playback. |
| Left extension (optional) | Shares the selected tick with the timeline, as in Lab’s BurnRow. |

The host supplies the timebase, duration, current tick and extension. It owns the clock, replay and what happens at the end.

## Scenarios

```gherkin
Feature: Playback

  Scenario: Inspect a graph in the compact standalone usage demo
    Given the demo offers seek-only and Play/Pause modes, each with or without BurnRow
    When I seek in the graph’s seek-only mode without BurnRow
    Then the graph and elapsed time show the selected tick

  Scenario: Play and pause an animation
    Given the animation is paused
    When I press Play
    Then the animation and timeline advance together
    When I press Pause
    Then both hold at the current tick
    And the timeline keeps its position and width through both button label changes

  Scenario Outline: Seek during playback
    Given a five-second animation is playing at 20 ticks per second with BurnRow
    When I seek to tick <tick>
    Then playback pauses with the animation and burn marker at tick <tick>
    And elapsed time shows <seconds> seconds

    Examples:
      | tick | seconds |
      | 0    | 0       |
      | 30   | 1.5     |
      | 100  | 5       |
```
