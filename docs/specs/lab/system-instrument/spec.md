---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-18T13:32:24Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-18T14:14:07Z"
---

# System instrument

## Context

The Lab's System instrument shows the live procedurally generated solar system
at tick zero so designers can inspect the Sun's fields, orbital placement and
seeded roster. It previews current procedural generation, not the stamped
Gauntlet star, frozen ranked Survival profile, fixed Practice preset or Planet
Inspector's specimen system.

## Blueprint

- The Lab provides the page at `/lab/system-instrument` in its wide layout and
  navigation. It supplies a seed to the Derelicts simulation so
  [Mode A](../../game/world/spec.md) selects the current profile for Core's
  [system generator](../../core/world/systems/spec.md).
  `SolarSystemGenerationSchema` governs the seed. Browser randomness chooses a
  seed only; world generation is deterministic.
- The preview uses `FlightLayers`, `drawFlightFrame` and the shared body
  appearance adapter under the [render contract](../../game/render/spec.md).
  It uses the generated geometry and fields without Lab scaling overrides.
- Each instance owns its scene, projection and painters. Material preparation
  happens outside drawing. A static preview needs no animation loop. Teardown
  disconnects resize handling and disposes resources; late material results do
  not attach to a disposed instance.
- The Lab supports widths of 1280px and above. Controls use shared tokens,
  normal action-button styling, keyboard focus and accessible error association.

## Scenarios

```gherkin
Feature: System instrument

  Scenario: Open the instrument
    Given a supported Lab viewport
    When I open System instrument
    Then the preview displays the current system for seed 2026 at tick zero
    And the labeled Seed number field, Generate and Randomize overlay the top of the instrument with the displayed seed at top right
    And these controls occupy no layout row, toolbar strip, raised fill or divider
    And there is no burger button, overlay pane, document editor, timeline, piloting or zoom control

  Scenario: Reproduce a system
    Given a generated preview
    When I enter another valid integer seed in 1–2147483647 without generating
    Then the last generated preview and its read-only seed remain visible
    When I select Generate or press Enter
    Then the preview matches current production generation for the entered seed at tick zero
    And repeating generation with that seed and profile yields the same complete system

  Scenario: Recover from invalid input or failed generation
    Given a valid preview
    When I try to generate with an empty, fractional, nonfinite or out-of-range seed
    Then an accessible field error appears and the preview is retained
    When a valid seed fails generation
    Then the failure is visible and the preview is still retained
    When generation succeeds
    Then the preview updates and the error clears

  Scenario: Randomize the seed
    Given a preview and a valid or invalid draft seed
    When I select Randomize
    Then the field receives a valid seed different from the displayed seed and any valid draft
    And the instrument immediately generates with that seed

  Scenario: Show the selected geometry
    Given a generated preview
    When the instrument draws the system
    Then it shows the Sun and every generated planet with production materials, body light, orbit, name and gravity HUD, and Sun danger and charging boundaries
    And it draws the warp circle at the selected profile's radius
    And bodies outside the generated roster, ships and gameplay effects are absent and no time or score advances

  Scenario: Preview a white-dwarf seed
    Given a seed that selects D under current procedural generation
    When I generate the preview
    Then it shows the generated white dwarf with its outer-only roster and no inner slots at tick zero

  Scenario: Show two planets of the same family
    Given a seed generates two Habitable planets
    When the instrument draws the system with materials ready
    Then both planets appear with their own generated ground and cloud choices, orbit and HUD identity

  Scenario: Preserve the system through resize
    Given a generated preview
    When the overview is laid out or resized within supported Lab widths
    Then the overview fits the whole system including circular paths, field edges and the complete warp boundary, with room for HUD labels
    And resize preserves the draft, displayed seed and generated world

  Scenario: Complete material loading after the seed changes
    Given the displayed seed changes while materials are loading
    When material preparation completes
    Then the instrument redraws the current system
    And a failed material uses the production stock-disc fallback and retains the HUD with a visible status message
```
