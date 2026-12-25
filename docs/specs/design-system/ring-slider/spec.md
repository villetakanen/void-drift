---
title: "RingSlider"
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-24T15:52:45Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-24T16:51:11Z"
---

# RingSlider

## Context

A ring slider is a native HTML range input styled with a ring-shaped thumb. It selects a numeric value within a bounded range.

## Blueprint

**Contract:** [`packages/design-system/src/RingSlider.svelte`](../../../../packages/design-system/src/RingSlider.svelte)

**Usage:** [/lab/ds/game-interface/slider](../../../../packages/design-system-docs/src/content/game-interface/slider.mdx)

### Architecture

The input preserves native keyboard, touch and form semantics and has a 44px
touch height. It announces the value directly, without a separate live region.
[Design system](../spec.md) owns shared focus and reduced-motion treatments.

## Scenarios

```gherkin
Feature: RingSlider

  Scenario: Read and hover an enabled slider
    Given an enabled slider with a numeric value
    When I view the slider
    Then a lime fill extends along the faint 2px track to the lime ring thumb
    And the label and value use neutral colors
    When I hover over the slider
    Then the unfilled track takes a faint lime tint

  Rule: The host controls the value text

    Scenario: Show a mixed value while editing
      Given a slider at 2.5 with unit `u`
      When the host supplies `Mixed` as its `valueText`
      Then the slider shows and announces `Mixed` in place of both number and unit
      And the fill and thumb stay at 2.5
      When I move the slider to 3
      Then the fill and thumb move to 3
      And the slider continues to show and announce `Mixed` until the host withdraws it

    Scenario: Use a host label in compact mode
      Given a host that displays the label and supplies `Mixed` as its value text
      When it renders the slider with `compact`
      Then the slider hides its label line, including the displayed value
      And it announces `Mixed`

    Scenario: Show an empty value
      Given a slider with a visible label
      When the host supplies an empty `valueText`
      Then the label and track remain visible without value text, fill or thumb
      And the slider announces `No value`

  Scenario: Disable the slider
    Given a slider showing its numeric value or host text
    When the host sets `disabled`
    Then the native input rejects focus, pointer and keyboard input and keeps its value
    And the whole slider, including its label, uses `--state-disabled-opacity`
    And the track has no hover tint
    And the slider still shows and announces the same value or host text

  Scenario: Step from the value the host applies
    Given a slider at 4 with step 0.25 whose host caps its value at 6.75
    When I move it to 9
    Then the thumb stops at 6.75 and the slider shows and announces 6.75
    When I press ArrowDown
    Then the value is 6.5
```
