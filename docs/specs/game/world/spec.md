---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-18T13:32:24Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-18T14:14:07Z"
---

# Mode A world

## Context

Mode A selects a world for each run. Practice uses a fixed system so pilots can
compare fittings in the same terrain. Ranked Survival keeps its seasonal world
while other runs use current world rules.

## Blueprint

Mode A selects the effective world profile and either the fixed preset or the
shared seeded generator. [Core systems](../../core/world/systems/spec.md) owns
procedural layouts, orbital placement, the warp radius and containment of the
complete outermost gravity well. Core also owns the
[star profile](../../core/world/star/spec.md), [planet mechanics and appearances](../../core/world/planets/spec.md)
and [gravity field](../../core/world/gravity-field/spec.md). The [Web spec](../../web/spec.md) defines
the app shell; it does not select the simulation's world profile or preset.

[Survival](../survival/spec.md#constraints) defines the seasonal freeze and its
release boundary. [Practice](../test-flight/spec.md) defines entry, flight and
exit rules; the preset here supplies its world. `PracticeSystemSchema` validates
the fixed-system tuning. The preset applies identity changes before mass lookup;
`gravity.practicePlanetMass` is an optional identity override only in Practice.

## Scenarios

```gherkin
Feature: Mode A world

  Rule: Only ranked Survival selects the frozen seasonal world

    Scenario Outline: Select world rules at launch
      Given a launch from the title screen or the Hangar for <run>
      When Mode A initializes the world
      Then it selects <rules> and <setup>

      Examples:
        | run                              | rules                           | setup                                         |
        | ranked Survival (Playground Off) | the frozen seasonal world rules | a seeded seasonal system                      |
        | unranked Survival                | the current world rules         | a seeded procedural system                    |
        | Derelicts                        | the current world rules         | a seeded procedural system                    |
        | Gauntlet                         | the current world rules         | stamped DA2 Sirius B with seeded surroundings |
        | Practice                         | the current world rules         | the fixed Practice preset                     |

    Scenario: Build Gauntlet around the stamped star
      Given a Gauntlet launch with any valid run seed
      When Mode A initializes the system
      Then it uses the named Sirius B anchor rather than drawing a star family or profile from the seed
      And the generator uses the run seed for Sirius B's outer planets under the Core D roster and placement rules

  Rule: Practice keeps a fixed Sun, Mercury, Venus and The Cradle

    Scenario: Build the reference system independently of the run seed
      Given a Practice launch with any run seed
      When Mode A builds the fixed preset under current world rules
      Then it selects the Core G7 reference, mapped from 70u to about 166.3u, with HUD label G7 Sun
      And the Sun uses the current star profile's extended above-surface gravity reach
      And the stock inner entry keeps id moon and shows Mercury with the shared inner Mercurial material
      And the stock middle gas entry becomes id venus and shows Venus with the shared amber cloud material and visual-only arc
      And the stock outer rock entry becomes id cradle and shows The Cradle with shared post-war Earth ground, Cirrus and physical air
      And all three keep their configured starting phases shifted by the fixed Practice phase seed, independent of the run seed
      And their circular orbits remain separated by more than the sum of their body radii and the fixed spawn remains clear
      And Mercury's whole body remains outside the Sun's danger field and inside charging

    Scenario Outline: Apply body scale without scaling the fixed circular orbits or travel speeds
      Given the fixed Practice body <planet> with original equivalent radius <r>
      When the preset places it under the current profile
      Then its actual radius is 1.5 × <r>, approximately <radius>
      And its orbit radius is <orbit>, measured centre to centre
      And its positive angular speed in radians per second is <speed> divided by <orbit>

      Examples:
        | planet     | r                             | radius     | orbit             | speed             |
        | Mercury    | 27u                           | 40.5u      | 258u              | 4u/s              |
        | Venus      | 27u × [1 + (12104/4879 − 1)/3] | 60.491289u | 258u × 108.2/57.9 | 4u/s × 35/47.4    |
        | The Cradle | 27u × [1 + (6371/2440 − 1)/3]  | 62.249385u | 258u × 149.6/57.9 | 4u/s × 29.78/47.4 |

    Scenario: Keep reference masses and air independent of body scale
      Given the fixed Practice planets under current world rules
      When their physics are prepared
      Then Mercury at 40.5u uses the shared Mercurial mass 870 with no identity override and matches the pull and reach of any same-radius Mercurial under the same tuning
      And Venus uses the independently stored gravity.planetMass.venus = 2844.850580940663
      And The Cradle uses the independently stored gravity.practicePlanetMass.cradle = 3186.6710241427595
      And each stored mass is based on 870 × (original equivalent radius / 27u)² × [1 + (surface gravity ratio to Mercury − 1)/3], with ratios 8.87/3.70 for Venus and 9.81/3.70 for The Cradle
      And neither stored mass is recomputed when body radius or Mercury tuning changes
      And The Cradle uses 10u of physical air from the tuned 4–22u depth range
      And contact, summed gravity and hard cutoff follow the shared rules
```
