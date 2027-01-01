---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2027-01-01T19:03:15Z"
verified:
  - by: "human:ville-takanen"
    at: "2027-01-01T19:31:40Z"
---

# Cockpit materials

## Context

The static cockpit designs were approved on 2026-11-03 in
[the gilded surface study](../../../../apps/web/src/content/lab/studies/gilded-surfaces-2026-11-03.mdx).

Motion among effects and device performance remain matters for human judgment.

Glass is a distinct object over flat hull planes. A shared green–space–gold
colour family supplies depth; crisp reflections follow its surface construction.
Apply the material only to approved cockpit glass and its defined frame, not
arbitrary hull panels or equipment. Round outlines do not require seams; corners
in an outline alone do not establish a ridge.

## Blueprint

### Architecture

Angles are relative to +x-forward ship geometry, using Canvas rotation. Materials
rotate with ships. They do not track world lighting. Gradients and gold framing
are an explicit cockpit exception to flat-fill hull rules, not a general style
change. No texture assets or simulation constants change.

`packages/mode-a/src/lib/cockpit-material.ts` owns the accepted procedural material
recipes. `drawBuild` applies them after hull geometry and before fittings in the
Hangar, Lab and flight. Study controls call those same recipes, suppressing the
normal material pass to avoid double layering. Controls reset to accepted values;
editing a study does not change production defaults.

## Scenarios

```gherkin
Feature: Cockpit materials

  Scenario: Draw the Daehan Scout dome
    Given the Scout's round dome and gold collar
    When the renderer draws the cockpit
    Then the dome retains its radius and has a continuous −70° gradient with dark radial edge roll-off
    And a crisp bowed reflection at −30° crosses the glass and the bronze-lit collar

  Scenario Outline: Draw an LHI two-plane canopy
    Given an LHI <ship> with its cockpit visible
    When the renderer draws the canopy
    Then a crisp centre ridge separates the two planes and the right pane is darker
    And straight reflection edges change direction at the ridge with the right reflection offset by 13% of canopy length
    And a thin gold line follows only the perimeter

    Examples:
      | ship    |
      | Wasp    |
      | Fiddler |

  Scenario: Draw the Aegis XF-1 visor
    Given the XF-1's six-corner visor outline
    When the renderer draws the cockpit
    Then the continuous visor shows a −79° gradient within its fixed thin gold perimeter
    And a bowed blue reflection (#427fe0) crosses the glass at −39° and 32% opacity
    And the glass has no centre ridge

  Scenario: Draw an approved cockpit at either scale
    Given a Scout, Wasp, Fiddler or XF-1 with fittings
    When the renderer draws the ship enlarged or at flight size
    Then it uses the same cockpit geometry and material recipe at both scales
    And the fittings appear over the cockpit
    And drawing preserves the caller's transforms, clipping and alpha
```
