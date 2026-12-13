---
generated:
  by: "openai-codex/gpt-6"
  at: "2026-12-13T17:34:59Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-13T18:29:02Z"
---

# Gravity tuning

## Context

Gravity tuning lets a designer see where a well bends a ship’s course and how its pull compares with the ship’s own thrust. Flying a fixed fleet through one adjustable well gives the designer four responses to the same field. Repeating each flight in empty space shows how much of its path the burn alone explains.

## Blueprint

The [Lab](../spec.md) room at `/lab/gravity-tuning` contains one static body in otherwise empty space. The designer selects a shared burn (B1 Course, B2 Turn or B3 Weave), sets the starting speed and adjusts the well’s mass, falloff, cut-off pull, body radius and centre. The settings pane shows the default alongside a changed value. The [configuration schema](../../../../apps/web/src/lib/gravity-tuning/config.ts) defines the document, units, defaults and validation limits.

The [fixed fleet](../../../../apps/web/src/lib/gravity-tuning/fleet.ts) uses game loadouts with empty hulls, light-ion side engines and unlinked engines. The Wasp has built-in stabilization. Both Fighters and the Corvette have stabilizers. The Wasp and first Fighter have no aft engines. The second Fighter and the Corvette each mount two aft light ions, leaving the Corvette’s third mount empty. Fleet composition, fittings and burn programs are fixed.

Every ship starts at the origin facing +x with the selected speed along +x and supplied power. The bench flies each ship twice with the same hull, equipment in the same mounts, hull and equipment properties, motion settings, burn and starting state. Only the well differs. The shared [Motion instrument](../motion-instrument/spec.md) owns the burn programs, trajectory calculation, screen interactions and optional energy analysis. The bench uses production [Gravity field](../../game/world/gravity-field/spec.md) physics for acceleration, reach, surface pull and contact response.

| View | What the designer reads |
| --- | --- |
| Path | Four ship paths, each paired with a dotted no-well reference in its legend colour. The well shows its centre, surface and reach ring. Markers locate contacts on the affected paths. |
| Motion graphs | Speed, pull in u/s² and distance to the well’s centre over time. The pull graph shows a dashed thrust line in each ship’s colour at its peak engine acceleration during the no-well run. |
| Settings pane | Well reach, pull at the body’s surface and surface pull as a multiple of each ship’s thrust. |

The page validates the agent-supplied starting document. The designer edits settings in the pane or drags the well, then uses Copy JSON to export the current configuration. Copy JSON is the only designer-facing document transfer control. A study or explicit designer decision records acceptance separately. Applying accepted values to the game follows the [Gravity field tuning workflow](../../game/world/gravity-field/spec.md).

## Scenarios

```gherkin
Feature: Gravity tuning

  Scenario: Compare a different burn
    Given the fleet is flying B1 Course
    When the designer selects B2 Turn
    Then all four ships and their four no-well references fly B2
    And the exported document changes only the burn selection

  Scenario: Make a fine adjustment to mass
    Given the well strength is 10000
    When the designer sets it to 10001
    Then the paths and measurements use a strength of 10001
    And the exported document changes only the strength to 10001

  Scenario: Move the well into a ship’s path
    Given the designer can see the default well and the fleet’s paths
    When the designer drags the well to a point where a ship contacts its surface
    Then the exported centre coordinates match the new position
    And the paths and measurements reflect the relocated well
    And a marker identifies each reported contact on the ship’s path
    And the path continues through the samples after contact

  Scenario: Open an invalid configuration
    Given an agent-supplied document contains an unknown well setting
    When the designer opens Gravity tuning
    Then the page lists the validation issues in place of the experiment

  Scenario: Refuse an impossible edit
    Given the bench displays the default experiment
    When the designer sets the cut-off pull to zero
    Then the pane explains why the setting is invalid
    And the displayed experiment and exported document retain the previous value
```
