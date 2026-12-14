---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-14T07:01:23Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-14T07:14:08Z"
---

# Flight suitability

## Context

The [design principle](../../../DESIGN.md#principles) calls for enough room to enjoy flying, not just enough to render it. The limits target desktops, laptops and landscape tablets. A small desktop window or split-screen pane must qualify on its own: a browser can measure its available layout space in CSS pixels but cannot reliably infer physical screen size or device type from those measurements.

## Blueprint

### Architecture

Core assesses supplied width and height in CSS pixels. It returns the same suitability result for the same dimensions, with no DOM, browser state or run state. The [Game Screen](../../game/game-screen/spec.md) governs how Mode A uses the assessment on entry and during play, including interruption and recovery.

### Constraints

Use the layout box that flight would occupy, after subtracting the left and right safe-area insets from its width and the top and bottom insets from its height. Assess that box before subtracting any flight gutters, not the active play area or the canvas backing store. The 640 CSS px height floor applies to the resulting safe height; do not deduct a separate browser UI allowance.

Use the same measurement at entry and during play. Reassess when the safe layout box changes, including changes due to resize, rotation, browser chrome or layout zoom. Pixel density, pinch magnification alone and temporary keyboard occlusion during score entry are not suitability criteria. Use the resulting safe dimensions, not device type or orientation labels.

The space is suitable only when all three limits hold. Compare the measured dimensions without rounding them to meet a limit.

| Limit | Inclusive test |
| --- | --- |
| Width | Width ≥ 1024 CSS px |
| Height | Height ≥ 640 CSS px |
| Aspect ratio | Width × 3 ≥ height × 4 (at least 4:3) |

## Scenarios

```gherkin
Feature: Flight suitability

  Scenario Outline: Assess the inclusive limits
    Given the safe flight layout box is <width> by <height> CSS pixels
    When Core assesses the dimensions
    Then the space is <result>

    Examples:
      | width | height | result     |
      | 1024  | 640    | suitable   |
      | 1023  | 640    | unsuitable |
      | 1024  | 639    | unsuitable |
      | 1024  | 767    | suitable   |
      | 1024  | 768    | suitable   |
      | 1024  | 769    | unsuitable |

  Scenario: Compare a landscape phone with the landscape iPad reference
    Given a landscape phone offers 932 by 430 CSS pixels of safe flight space
    And the landscape iPad reference offers 1024 by 768 CSS pixels
    When Core assesses the two boxes
    Then the phone's space is unsuitable even though it meets the aspect limit
    And the landscape iPad reference space is suitable

  Scenario: Assess a tablet after rotation
    Given a tablet offers 1024 by 768 CSS pixels of safe flight space
    When it rotates and Core assesses the new safe box of 768 by 1024 CSS pixels
    Then the space is unsuitable

  Scenario: Use the split-screen pane rather than the whole display
    Given a desktop window offers 1440 by 900 CSS pixels of safe flight space
    When it moves into a split-screen pane and Core assesses the new safe box of 960 by 720 CSS pixels
    Then the space is unsuitable even though the full window was suitable

  Scenario: Compare space after insets and before gutters
    Given a flight layout box is 1040 by 640 CSS pixels before insets
    And its only safe-area inset is 16 CSS pixels on the left
    When Core assesses the safe dimensions of 1024 by 640 CSS pixels
    Then the space is suitable
    When that inset grows to 17 CSS pixels and Core assesses 1023 by 640 CSS pixels
    Then the space is unsuitable
```
