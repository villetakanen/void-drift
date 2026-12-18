---
title: "Spec: Habitable worlds"
status: draft
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-17T13:57:35Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-17T14:10:05Z"
---

# Habitable worlds

## Context

Habitable is the generated Earth-reference archetype. A current procedural
system can have zero, one or two Habitable worlds beyond the inner Mercurials.
Independent ground and cloud choices vary their appearance without changing
other families' radius streams or the named [Practice preset](../../../../game/world/spec.md).

## Blueprint

Core contains the seeded Habitable family, its validated `HabitableAppearanceSchema`
and the appearance adapter used by flight, System instrument, decorative
generated systems and Planet Inspector. The Inspector validates its family
input. The [planet contract](../spec.md) defines shared physics, air and
composition; [Seeded Solar System](../../systems/spec.md) defines the generator,
roster and warp boundary; [Gravity field](../../gravity-field/spec.md) defines
translated pull and cutoff at equal altitude.

Production ground and cloud maps carry their adjacent prompts and provenance;
source ground concepts and cloud studies are retained. Prepare the maps once as
wrapping cylindrical atlases, with ground wrap and polar joins conditioned
offline and cloud density converted to alpha at preparation. Draw by projecting
native images and applying shared light without per-frame pixel work.

## Scenarios

```gherkin
Feature: Habitable worlds

  Rule: The Habitable family preserves mass and air at the current body scale

    Scenario Outline: Radius and direct mass
      Given a Habitable specimen at <size> of current Earth reference radius RE
      And RE = 1.5 × 27 × [1 + (6371/2440 − 1)/3], approximately 62.249385u
      When its gravity is prepared
      Then its body and well both use ME × [0.70 + 0.30 × R/RE], or <mass> of ME, with ME = 3186.6710241427595
      And the same formula uses the original equivalent radius against the original Earth reference when both radii are divided by 1.5
      And its gravity follows the shared falloff and translated hard cutoff
      And its separately stored air is 10u deep with drag coefficient 0.8, shared density and heat cue, and no atmospheric hull damage

      Examples:
        | size | mass |
        | 80%  | 94%  |
        | 100% | 100% |
        | 120% | 106% |

    Scenario: Choose a repeatable world and its surfaces
      Given the same validated seed, effective generation rules and configuration across current-world consumers
      When the procedural system produces one or more Habitable worlds
      Then each Habitable slot samples its own radius and surface choices
      And a dedicated stream chooses radius uniformly from 0.8 RE to 1.2 RE (about 49.799508–74.699262u)
      And independent streams choose uniformly one ground (archipelago or violet) and one cloud map (fronts, cover-20 or cover-40)
      And each world's choices stay fixed and the matching generation inputs reproduce its geometry, materials, physics and starting phase
      And all six surface combinations are available across seeds
      And the Habitable draws do not consume the Sun or Mercurial radius streams

    Scenario Outline: Bind two Habitable worlds to their chosen surfaces
      Given two Habitable worlds with <choices> ground and cloud pairs
      When one consumer prepares and draws both appearances
      Then each body draws its own selected pair at its own position and scale
      And the consumer prepares <materials> for the two bodies
      And prepared atlases for the same source map are reusable across pairs and consumers

      Examples:
        | choices   | materials                      |
        | identical | one shared material            |
        | different | one material per distinct pair |

    Scenario: Draw two independent surfaces
      Given a Habitable world with its prepared ground and cloud maps
      When simulation ticks advance
      Then ground turns every 93.9s and clouds every 46.95s at body radius plus 2/5 of the air depth
      And clouds are white with opaque cores and soft density edges
      And haze and blue rim use the shared Cradle composition, with light covering the cloud radius

  Rule: Generation places the complete air envelope outside charging

    Scenario: Place a selected Habitable world
      Given an outer slot selected as Habitable for flight or a preview
      When the generator places that world
      Then the generator uses its full air envelope in the shared placement and swept-orbit clearance rules
      And its body and air stay inside warp and clear of charging and neighboring planet bodies and air envelopes throughout the orbit
      And the world has type habitable and displays its star/ordinal name

    Scenario: Reject invalid or impossible placement
      Given invalid placement inputs or no orbit meeting system clearance and containment
      When generation attempts to place Habitable
      Then generation fails explicitly rather than returning an invalid layout

  Rule: Inspection and flight consume the same family

    Scenario: Inspect and replay
      Given Habitable selected in Planet Inspector with the production radius range and all six material combinations available
      When radius, ground or clouds are edited
      Then inspection pauses and retains its clock and orbit angle
      And backward seeking preserves those edits
      And Reset restores the opening document

    Scenario: Fly through a Habitable atmosphere
      Given a ship flying through Habitable air
      When the player uses keyboard or landscape touch controls
      Then the controls continue to steer the ship while shared atmospheric effects apply
```
