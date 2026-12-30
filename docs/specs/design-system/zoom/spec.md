---
generated:
  by: "openai-codex/gpt-6"
  at: "2026-12-29T18:38:17Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-29T18:40:07Z"
---

# Zoom

## Context

Zoom controls the magnification of a view.

## Blueprint

**Contract:** [Zoom](../../../../packages/design-system/src/Zoom.svelte)

**Usage:** [/lab/ds/tools-and-publications/zoom](../../../../packages/design-system-docs/src/content/tools-and-publications/zoom.mdx)

### Architecture

Zoom uses a [SegmentedControl](../segmented-control/spec.md) with one framing option followed by fixed magnifications in ascending order.

| Option | Effect |
| --- | --- |
| Fit | Shows the whole subject. |
| Auto | Lets the host camera frame the view. |
| 1×, 2×, 4×, 8× | Multiply the host’s base scale around the current focus. |

The host supplies Fit or Auto, the available magnifications and the current selection. It applies changes without seeking, pausing or starting playback.

## Scenarios

```gherkin
Feature: Zoom

  Scenario: Restore framing in the standalone usage example
    Given the example shows the whole subject at Fit
    When I choose 2×
    Then 2× is selected and the subject appears at twice the base scale
    When I choose Fit
    Then the whole subject is visible again

  Scenario: Return to the camera during playback
    Given a moving subject stays at 4× during playback
    When I choose Auto
    Then the host camera resumes framing the scene as playback continues
```
