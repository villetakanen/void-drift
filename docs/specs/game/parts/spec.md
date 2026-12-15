---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-15T07:18:40Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-15T07:42:42Z"
---

# Parts

## Context

A part is an engine, weapon or piece of support equipment that a pilot fits to a ship’s slot. By choosing parts, the pilot trades mass and energy for propulsion, firepower, storage or collection.

## Blueprint

A slot accepts a part by category. Every fitted part adds its mass and the capabilities defined for that part.

### Architecture

| Source | What it defines |
| --- | --- |
| [Parts catalog and loadout schema](../../../../packages/mode-a/src/lib/schemas/loadout.ts) | `PARTS` is the single catalog for flight, screens, specs and tests. `PartSchema` and `PaidIgnitionPartSchema` validate shared catalog fields such as name, description, fluff, category, mass and release class, as well as kind-specific fields. Stable IDs keep compatible saved fittings loadable, including `fusion` for the [Fission engine](../fission-engine/spec.md). |
| `slotAccepts` in the loadout schema | One slot type and one part category determine compatibility for both [Hangar](../hangar/spec.md) choices and saved-fitting validation. |
| [Ships](../../core/ships/spec.md) and [Playground](../playground/spec.md) | Ships defines slots, energy and fitted ship figures; Playground defines sanctioning. |
| [Part figures](../../../../packages/mode-a/src/lib/part-figures.ts) | Card figures derive from the same part data and rules as flight. |

### Constraints

**Fitting validity.** Required engine slots must be fitted. Optional slots may be empty except as needed to satisfy a declared propulsion group. Where a chassis permits alternative side-engine pairs, at least one of those pairs must be fitted; universal-slot engines do not count toward that requirement. Each linked pair (see [Ships](../../core/ships/spec.md#architecture)) must carry the same part at both physical mounts or, where permitted, be empty at both. Validate the whole fitting against these rules regardless of Playground.

**Storage and collection.** Storage parts contribute their catalog capacity to the ship. Collector parts contribute their catalog collection capability and add energy only when their collection conditions are met. [Ships](../../core/ships/spec.md#constraints) defines starting energy and the capacity limit.

**Part cards.** A card shows the catalog name and approved fluff when present, otherwise the technical description. Every sanctioned part must have approved fluff that uses practical, affectionate pilot humour, omits numeric specifications and fits two lines on a 300-pixel card.

Mass comes first. The card shows at most three further figures.

| Part | Figures after mass |
| --- | --- |
| Engine with continuous draw | Thrust, energy per second while operating and cruise contribution. |
| Fission | Impulse and energy cost per ignition per nozzle, and cruise contribution. |
| Weapon other than the plasma rifle | Damage per second (shown as a range when damage varies), sustained draw and reach. |
| Plasma rifle | None. |
| Storage | Capacity. |
| Collector | Rate and condition, from catalog solar multipliers or the shared gravity collection rule. |

**Engines.** Engines contribute propulsion and cruise speed and consume power when operating. A charged engine supplies neither thrust nor steering until input has been held for its charge length. Release or power loss resets the charge. The [Fission engine spec](../fission-engine/spec.md) defines paid ignition and recovery.

Ion engines share one form, beam and steady response. At equal ship mass, acceleration from rest scales with catalog ion strength relative to the light ion. Each entry supplies its own draw, form proportions and plume length, width and ink. Missing ion values fail type checking. Adding a family member requires only catalog data and art. Flight, plume drawing and engine lists read the family from the catalog without part-ID checks. [Ion beam drawing](../../../../packages/core/src/lib/effects/ion-beam.ts) builds one cached stamp per style and renders its specified dimensions and ink.

**Artwork.** Each new part ships with an SVG master, the drawing artefacts its rendering needs derived from that master (such as pose faces, stamps, mount geometry or engine nozzle geometry), and a design-system page showing the master and renderings together. Existing art gains the same deliverables when it changes. The [engine art converter](../../../../scripts/engine-art-from-svg.mjs) reads [engine masters](../../../../packages/mode-a/src/lib/art/engines/) by part ID; the [master parity test](../../../../packages/mode-a/src/lib/engine-masters.test.ts) checks the result. The card, [ship drawing](../../../../packages/mode-a/src/lib/build-renderer.ts) and plume geometry use the same [engine art](../../../../packages/mode-a/src/lib/engine-art.ts), with catalog, two side-lit and aft poses.

The card centres the art in its own frame. On any hull the part’s mount point offsets that frame along the slot axis, plus any hull adjustment. Plumes start at the drawn nozzle.

The [plasma rifle](../plasma-rifle/spec.md) has a white-blue receiver centred on its slot at the accepted scale. Paths derived from its [unlit master](../../../../packages/mode-a/src/lib/art/weapons/plasma-rifle.svg) draw the card and fitted World view. Its full silhouette contributes to the collision envelope.

#### Weapon operation

[Flight rules](../../../../packages/mode-a/src/lib/salvage.ts) own targeting, firing, energy and damage, with [shared tuning](../../../../packages/mode-a/src/lib/schemas/salvage.ts). Weapon presentation cannot spend energy or apply damage.

[Controls](../controls/spec.md#automatic-weapons-command) govern who can select Auto or Off and when. Auto permits automatic fire. Off treats every player weapon, including point defence, as having no targets. It prevents new shots, debits for those shots and shot cooldowns. [Target acquisition and retention](../targeting/spec.md), funded effects, [rifle venting and release](../plasma-rifle/spec.md#automatic-charge-cycle), recovery and enemy operation continue under their own rules.

Defence weapons draw before guns, then slot order decides. Each weapon debit uses the energy left by earlier loads and must leave at least 10 energy on the firing ship, regardless of capacity, for players and opponents alike. Exactly 10 is allowed. An unfunded shot or launch spends nothing and starts no cooldown or reload. Life support, engines (including Fission ignition) and stabilizers keep their own energy rules.

The player’s energy emergency is active only if at least one functional mount is fitted and none can fund its next debit while keeping the reserve. Check each mount against the same current balance without spending energy. For weapons that pay in a single debit, check the full shot or launch cost. For weapons that charge incrementally, check the full release cost only in the charging phase at full charge. Otherwise, any positive energy above the reserve passes the funding check. Targets, cooldown, other readiness and the Auto/Off choice do not affect the funding check.

## Scenarios

```gherkin
Feature: Parts

  Scenario: An incompatible saved part
    Given a saved fitting places a part in a slot that does not accept its category
    When the fitting is validated
    Then the fitting is rejected

  Scenario: Universal engines cannot replace required side propulsion
    Given a Corvette Mk.1 fitting has engines in both universal mounts but neither side pair is fitted
    When the fitting is validated
    Then the fitting is rejected

  Scenario: Releasing a charged engine before it is ready
    Given the pilot has held a charged engine’s input for less than its charge length
    When the pilot releases the input and presses it again
    Then the engine supplies neither thrust nor steering until the full charge length has elapsed again

  Scenario: The first mount changes what the next can afford
    Given a ready defence weapon and a ready gun each need 0.2 for a shot
    And both have targets in Auto with 10.3 energy available
    When the defence weapon fires
    Then the gun holds fire with 10.1 energy left and starts no cooldown

  Scenario Outline: A shot keeps the same reserve on every ship
    Given a <ship> ship with capacity <capacity> and an otherwise valid 0.2-energy shot
    When the mount evaluates the shot at 10.19 energy
    Then it spends nothing and starts no shot or cooldown
    When the mount evaluates the shot at 10.2 energy
    Then it fires and leaves exactly 10 energy

    Examples:
      | ship     | capacity |
      | player   | 300      |
      | opponent | 100      |

  Scenario: Life support can use the reserve
    Given a ranked Survival ship holding 10 energy with no incoming charge
    When life support draws its normal energy
    Then the ship’s energy falls below 10

  Scenario: One affordable weapon clears the emergency even in Off
    Given two functional mounts with next costs of 0.1 and 0.2 in Off
    When the ship has 10.15 energy
    Then the cheaper mount clears its energy check and the alert stays inactive

  Scenario Outline: Funding can clear the emergency without allowing a shot
    Given a player ship with only a 0.2-energy cannon and <condition>
    When its energy is 10.19
    Then the energy emergency is active
    When its energy reaches 10.2
    Then the energy emergency clears and the cannon does not fire

    Examples:
      | condition               |
      | no valid target         |
      | the cannon cooling down |
      | weapons Off in Practice |

  Scenario Outline: No functional mounts means no weapon energy emergency
    Given a player ship with <fitting>
    When the ship holds 10 energy
    Then there is no weapon energy emergency

    Examples:
      | fitting                  |
      | no fitted weapons        |
      | only a disabled rail gun |
```
