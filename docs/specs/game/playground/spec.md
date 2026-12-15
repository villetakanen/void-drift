---
title: "Spec: Playground"
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-15T07:22:31Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-15T07:42:42Z"
---

# Playground

## Context

Playground lets players try ships, parts and world features outside the rules
for ranked Survival. Sanctioning is a boundary of ranked play, not a stage of
development. A complete ship or part can remain playable in Playground
indefinitely without entering ranked play.

## Blueprint

The player makes one choice: Playground **Off** or **On**.

- **Off:** Only sanctioned ships and parts can be flown, using the release's
  baseline tuning.
- **On:** Unsanctioned content can be flown. No run is scored or ranked, and
  no run can submit a score, even with an entirely sanctioned build.

Playground does not change the selected flight mode. The [game contract](../spec.md#constraints)
sets mode-specific ranking and run-complete presentation.

### Architecture

- **Catalog.** The [loadout catalog and Zod schema](../../../../packages/mode-a/src/lib/schemas/loadout.ts)
  require a `releaseClass` for every player chassis in `CHASSIS` and every
  part in `PARTS`: `scored` means sanctioned and `preview` means unsanctioned
  (Playground-only for flight). These entries provide the default classes.
  Stabilizers are a ship option and follow their ship.
- **Release roster.** `PLAYER_ROSTER` determines player ship membership and
  the effective classes of ships and parts, applying release overrides to the
  catalog defaults. Choosers, launch gates and scoring eligibility use those
  effective classes without keeping separate lists. A release can upgrade or
  replace a ship in the player roster and designate ships or parts as
  Playground-only.
  Changes that affect ranked Survival follow the [game's ruleset boundary](../spec.md#constraints).
  The Playground Switch gates use of the roster the release ships; it does not
  switch ship revisions. [Active ship](../active-ship/spec.md#constraints) owns
  recovery when a saved ship or fitting no longer validates against the roster.
- **Setting.** `ExperimentalSettingSchema` in
  `packages/mode-a/src/lib/schemas/settings.ts` defines the per-device setting.
  `apps/web/src/lib/stores/ship-setup.ts` owns it alongside the active ship,
  persists it across visits at `void-drift:experimental`, parses it on load,
  and reads a missing or invalid value as Off.
- **Control.** The shared binary Switch is labeled **Playground** and lives in
  the [Hangar](../hangar/spec.md) opening. Choosing a ship, fitting a part or
  flying a run leaves the setting unchanged. A valid [Hangar build link](../hangar/spec.md#build-links)
  can enable Playground as part of an import; Hangar owns link resolution and
  import behavior. The setting cannot change during a run.
- **Eligibility.** The [game contract](../spec.md) owns which runs are ranked;
  Playground supplies the setting it reads. Firestore rules bound submitted
  data and cannot see the setting. The [scores contract](../scores/spec.md) keeps
  the leaderboard casual and client-reported; neither the score schema nor
  Firestore rules keeps a list of sanctioned ships.

### Constraints

- **Corvette roster eligibility.** The fourth player ship is the
  [Advance X-D Pursuit Corvette Mk.1](../../core/ships/corvette-mk1/spec.md)
  (`corvette-mk1`), classed `preview`. Its eligibility is Playground-only
  and does not change ranked Survival. `corvette` retires from the player
  roster only: it still identifies the Mark II Escort Frigate in historical
  scores and is not an alias for `corvette-mk1`.
- **Playground-only tuning.** Playground On can override tuning for sanctioned
  ships in every Mode A flight mode: Survival, Practice, Derelicts and Gauntlet.
  In all four modes, `fighter-mk2` uses `lifeSupportDrain: 0.72` with Playground
  On and `0.8` with it Off. Hangar estimates and flight use the same effective
  tuning. Overrides do not change chassis IDs, saved parts or system options.
- **Toggling.** The Switch changes the setting without a confirmation dialog.
  In either direction it keeps the active ship and leaves every ship's saved
  parts and system options unchanged.
- **Catalog identification.** Unsanctioned parts remain identifiable with
  Playground On or Off. [Hangar constraints](../hangar/spec.md#constraints)
  define part order and card states. Ship tabs have no catalog badge.
- **Off, catalog.** Listed unsanctioned ships and compatible, non-retired
  unsanctioned parts remain visible in the Hangar. Unsanctioned ship tabs use the shared unavailable
  state, and unsanctioned part cards are disabled. The choosers do not let the
  player select or fit them by pointer, keyboard or touch. Unfitted unsanctioned
  cards fade to quarter strength.
- **Off, active build.** If an unsanctioned build is active, including after a
  toggle or a valid build-link import, its ship tab stays selected and is
  unavailable if the ship is unsanctioned. Unsanctioned fitted parts stay
  fitted, identifiable and disabled until removed or replaced.
- **Off, launch.** An unsanctioned ship or any unsanctioned fitted part blocks
  every launch from the title screen and Hangar. The title screen explains
  why and leads to the Hangar. With the setting still Off, the Playground
  launch block clears as soon as the active ship and all its fitted parts are
  sanctioned.
- **On, catalog.** Listed ships are selectable and their tabs use the ordinary
  available state. Compatible parts can be fitted subject to the usual restrictions.
- **Fitting restrictions.** Playground does not override fitting restrictions
  or part retirement. See [Hangar constraints](../hangar/spec.md#constraints)
  for the rail gun's retirement. Launch eligibility still checks retained
  retired fittings like any other fitted part.
- **World features.** Playground does not change the default system profile
  defined by the [system contract](../world/systems/spec.md) or automatically
  enable world experiments. Each mode's contract defines its world features.
  Validated flight settings capture the Playground value at launch; reset
  and replay retain that value and the run's world-feature selection.
- **In-flight scoring notice.** In Survival with Playground On, the flight
  screen shows “SCORING OFF” in place of the running score.
- **Run status.** The title screen uses the red status slot below the menu
  panel, above the decorative ship and separate from the PRESS START control
  group. With Playground On it reads “PLAYGROUND ACTIVE” and “UNRANKED PLAY”
  on separate lines. With Playground Off and an unsanctioned active build, it
  reads “PLAYGROUND OFF” and “UNSANCTIONED BUILD” on separate lines without
  interrupting normal title hint rotation. These indications are absent with
  Off and a sanctioned build. The shared `PlaygroundStatus.svelte` owns the
  copy and red text treatment. The Hangar shows the same status; see
  [Hangar constraints](../hangar/spec.md#constraints) for placement and header
  stability. Catalog indicators are separate from run status.

## Scenarios

```gherkin
Feature: Playground

  Scenario: Sanctioned play is ranked
    Given Playground is Off
    And the active ship and all its fitted parts are sanctioned
    When I start a Survival run and complete it
    Then the run is ranked and I can see my score

  Scenario: Toggling preserves an unsanctioned active ship
    Given Playground is On and a listed unsanctioned ship is active
    When I turn Playground Off in the Hangar
    Then the same ship stays selected with its fitted parts and system options unchanged
    And its tab is unavailable and I cannot launch it
    When I turn Playground On again
    Then the same ship and build stay active and I can launch it

  Scenario: Tune the same Fighter only in Playground
    Given Playground is Off and my sanctioned Fighter Mk.2 build is active
    When I turn Playground On in the Hangar
    Then the same build stays active and its estimates reflect the lower life-support drain
    When I launch Practice
    Then the flight uses the same lower drain as the estimates
    When I return to the Hangar and turn Playground Off
    Then the estimates and next Practice flight use the baseline drain without changing the build

  Scenario: Unsanctioned content is locked while Off
    Given Playground is Off
    When I open the Hangar
    Then listed unsanctioned ship tabs are unavailable and compatible, non-retired unsanctioned parts stay visible and identifiable
    And I cannot select or fit them through the choosers

  Scenario: Turning Off blocks launch until the build is sanctioned
    Given Playground is On
    And the active ship is sanctioned and has one unsanctioned part in an optional slot
    When I turn Playground Off
    Then the part stays fitted, identifiable and disabled
    And I cannot start a flight from the Hangar
    When I return to the title screen
    Then the start action is unavailable
    And the title screen tells me why and offers the Hangar
    When I remove the unsanctioned part in the Hangar
    Then I can start a flight again

  Scenario: On means unscored, whatever is fitted
    Given Playground is On
    And the active ship and all its fitted parts are sanctioned
    When I fly a Survival run
    Then the flight screen shows my time and “SCORING OFF” instead of a score

  Scenario: Playground status is visible before flight
    Given Playground is On
    When I view the title screen
    Then I can readily recognize that Playground is active and the run will be unranked
    And the status is separate from the Start control group

  Scenario: A blocked build warning leaves title hints rotating
    Given Playground is Off
    And the active build includes an unsanctioned ship or part
    And reduced motion is not requested
    And the viewport supports rotating title hints
    When I view the title screen
    Then the red status reads “PLAYGROUND OFF” and “UNSANCTIONED BUILD”
    And PRESS START is unavailable
    And the rotating title hints continue to change

  Scenario: A corrupted setting falls back to Off
    Given the stored Playground setting is not valid
    When I load the game
    Then Playground is Off

  Scenario: Choices survive a visit
    Given I turned Playground On, chose another ship and refitted it
    When I reload the game
    Then Playground is On
    And the title screen shows that ship with that fitting
```
