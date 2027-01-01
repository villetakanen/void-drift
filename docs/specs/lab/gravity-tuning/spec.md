---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2027-01-01T19:01:17Z"
verified:
  - by: "human:ville-takanen"
    at: "2027-01-01T19:31:40Z"
---

# Gravity tuning

## Context

Gravity tuning is the [Lab](../spec.md) bench for deciding how a gravity well
works, metrics first: one well with given values, flown by real ships, read
against each ship's thrust. The bench uses Core's [gravity model](../../core/world/gravity-field/spec.md);
the reasoning behind it is in [Gravity model](../../../gravity-model.md).

It is one of two benches with one subject each. Ship tuning (the Motion instrument’s no-gravity screen,
[motion-instrument.md](../motion-instrument/spec.md)) compares ships with no gravity; Gravity
tuning studies one well with ships that cannot be changed. These restrictions
belong to these configured Lab uses, rather than every Motion instrument instance.

## Blueprint

### Architecture

`packages/lab` contains the bench UI, model and `GravityTuningConfig` schema,
with the bench tests beside the code they cover. The bench uses the shared
[Motion instrument runtime](../motion-instrument/spec.md#architecture).

The Lab Astro integration registers the canonical `/lab/gravity-tuning` route
in development and the static build. The page keeps the existing
[Lab workbench frame and navigation](../workbench/spec.md) and the label
“Gravity tuning”.

#### The well

One static well in empty space: no sun, no planets, no orbit. The well is a body
with a surface.

The configured inputs are the well's mass (`strength`), production falloff
selection (`falloff`), cut-off pull (`cutoff`), body radius (`radius`) and centre
(`x`, `y`). Their units, accepted ranges and defaults are listed under Settings.

[Core gravity](../../core/world/gravity-field/spec.md) defines the force law,
reach and cut-off, integration rules and planet contact response. The bench uses the
production functions `massWellAcceleration`, `massWellPull`, `massWellReach` and
`bounceOffSurface` from `packages/core/src/lib/physics/Physics.ts`. It supplies
configured values to those functions and displays their results; it defines no
separate gravity or collision law. The well uses the bench document's mass,
cut-off and falloff to calculate reach. Changing its body radius does not
select or apply a game's world-profile edge offset.

#### The ships

Four fixed ships, flown as the game builds them; the bench offers no ship,
loadout, part or engine option. Hulls are empty (the burns run on supplied power,
as in the instrument). The bench imports the game's ship and equipment
definitions rather than copying them.

| Label              | Chassis  | Side      | Aft                         | Stabilizers | Linked engines |
| ------------------ | -------- | --------- | --------------------------- | ----------- | -------------- |
| Wasp               | wasp     | light ion | none                        | built in    | no             |
| Fighter            | fighter  | light ion | none                        | yes         | no             |
| Fighter, aft ions  | fighter  | light ion | light ion, light ion        | yes         | no             |
| Corvette, aft ions | corvette-mk1 | forward pair light ion, rear pair empty | light ion, light ion | yes | no |

Each loadout is a `LoadoutSchema` value (`packages/mode-a/src/lib/schemas/loadout.ts`).

#### The flight

The bench uses the instrument's three shared burns: B1 Course, B2 Turn, B3 Weave
(840 ticks at 60 Hz). The bench never copies, adds, removes or edits a burn.

Every ship starts at the origin with heading 0 (+x) and velocity `startSpeed`
along it, with supplied power. The bench calls the instrument's `calculate` with
its `Flight` options (`startSpeed`, `pull`, `contact`). The well and contact
callbacks use the production physics functions above. `flyBench` samples each
ship's path, pull, distance to the well's centre and contact events.

Each ship also runs without the well as its shadow reference. The shadow uses the
same hull, equipment in the same mounts, hull and equipment properties, motion
settings, burn, starting position, heading and velocity. Gravity is the only
difference in simulation conditions. Its path is displayed beside the configured-well
result, following the shared Motion instrument contract.

Each ship's thrust is its peak engine acceleration on the unaffected path (the
instrument's acceleration measure), the reference for how strong the well is
against that ship.

#### Settings

The bench exposes these gravity settings:

| Setting        | Meaning                          | Range                       | Default          |
| -------------- | -------------------------------- | --------------------------- | ---------------- |
| Starting speed | `startSpeed`, u/s along +x       | 0–1000                      | 0                |
| Well strength  | `well.strength`, the well's mass | > 0, up to 100000           | 2400             |
| Cut-off pull   | `well.cutoff`, u/s²              | > 0, up to 10000            | 50               |
| Falloff        | `well.falloff`                   | `inverse-square`, `inverse` | `inverse-square` |
| Body radius    | `well.radius`, u                 | > 0, less than the reach    | 40               |
| Well position  | `well.x`, `well.y`, u            | each within ±10000          | (1000, 150)      |

The selected burn is part of the experiment configuration. Choosing B1, B2 or B3
recalculates every ship and its no-well reference using that input program.
The [Motion instrument](../motion-instrument/spec.md#energy-comparisons) governs
optional energy analysis. The bench offers no other settings.

#### Document

The page supplies the agent's starting document. `GravityTuningConfig` parses
it so the designer can export exact current values for discussion. The schema
accepts the default document:

```json
{
  "version": 1,
  "burn": "course",
  "startSpeed": 0,
  "well": {
    "x": 1000,
    "y": 150,
    "strength": 2400,
    "cutoff": 50,
    "falloff": "inverse-square",
    "radius": 40
  }
}
```

The schema rejects invalid documents, including an unknown key, a negative
starting speed, zero strength or cut-off, an unknown falloff, a body radius at
or beyond the reach, or a burn outside B1–B3. The bench lists issues in place of
the view for an invalid starting document. It refuses invalid edits with a
reason and keeps the last valid settings.

The document preview and Copy JSON use the latest valid settings, including the
burn, well position and optional energy analysis. The pane offers export only;
it has no designer-facing configuration import control.

#### Views

`GravityTuning` uses the shared `MotionInstrumentScreen` and its parts
(`PathPane`, `BurnRow`, `TimeGraph`, `Legend`, `SideSheet`) for viewports 1280px
wide and up:

- Path pane: the four paths, each with its unaffected path dotted in the same
  colour; the well as its surface, centre and reach ring; a mark at each contact.
  The well can be dragged to set its position.
- Graphs with energy analysis off: speed, gravity (the well's pull on each ship,
  u/s², with each ship's thrust as a dashed line in its colour) and distance to
  the well's centre.
- Legend: the four ships in their fixed colours.

`GravityPanel` presents the settings, with defaults shown when changed; the
reach derived from production physics, surface pull (the pull at the body's
radius) and that pull as a multiple of each ship's thrust; then the document
preview and Copy JSON. A valid gravity edit redraws the views and updates the
document.

#### Handoff

The copied document records the experiment settings, not their acceptance.
Acceptance is recorded separately in the study or an explicit designer decision;
the bench changes no game value. An accepted falloff, cut-off or mass reaches the
game through the tuning workflow owned by [Gravity field](../../core/world/gravity-field/spec.md).

## Scenarios

```gherkin
Feature: Gravity tuning

  Scenario: Change the experiment's burn
    Given a gravity experiment using B1
    When the designer selects B2
    Then every ship and its no-well reference are recalculated using B2
    And the configuration records B2
    And all other experiment settings remain unchanged

  Scenario: Make a small gravity adjustment
    Given the well strength is 10000
    When the designer changes it to 10001
    Then the simulation uses a well strength of 10001
    And the exported configuration contains 10001
    And all other experiment settings remain unchanged

  Scenario: Apply configured gravity settings
    Given an experiment with a configured well
    When the designer changes a valid well setting
    Then the shared simulation receives the updated configuration
    And the paths and measurements display the production simulation's results

  Scenario: Display a no-well reference
    Given an experiment with a configured well
    When the instrument displays a ship's paths
    Then its reference path uses the same ship, burn and starting conditions
    And the reference simulation omits the well

  Scenario: Moving the well
    Given the default document
    When the designer drags the well to a new point
    Then the document's well.x and well.y are that point and the paths redraw

  Scenario: Display a production contact event
    Given the production simulation reports a ship contacting the body
    When the instrument displays the resulting path
    Then a contact marker appears at the reported contact
    And the path displays the subsequent simulation samples

  Scenario: An impossible setting
    Given the default document
    When the designer sets the cut-off pull to 0
    Then the value is refused, the previous value stays and the reason is shown
```
