---
title: "Spec: Playground"
status: draft
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-09T08:51:21Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-09T09:02:03Z"
---

# Playground

## Blueprint

### Context

Playground lets the player play around with ships, parts and world features outside the rules
for the core scored game. A ship or part is sanctioned for ranked play or it is unsanctioned. That is
a boundary of the rules, not a stage of development. An unsanctioned
ship or part can be complete and intentionally available for play, and may
remain outside those rules indefinitely. No eventual promotion is promised.

Playground changes which ships and parts the player can choose. It keeps the
selected flight mode and can enable experimental or
upcoming world features. The default seeded solar system, including its
yellow-family G star, is shared by ranked Survival and the other gameplay
modes. Playground controls catalog access and score eligibility, not this
system profile. Public availability does not imply ranked eligibility.

The player makes one choice: Playground **Off** or **On**.

- **Off:** only sanctioned ships and parts can be flown, and every Survival run
  that starts is scored and ranked.
- **On:** unsanctioned content can be flown, and no run is scored. The run shows
  its time, and a scoring-off notice where the score would be.

Playground is not a game mode of its own: it is the same Survival, Practice,
Derelicts and Gauntlet. What is fitted never changes scoring on its own: with
Playground On, a ship carrying only sanctioned parts still flies an unscored run.

### Architecture

- **Sanctioned and unsanctioned.** Every chassis in `CHASSIS` and every part in
  `PARTS` (`packages/mode-a/src/lib/schemas/loadout.ts`) is either sanctioned
  for ranked play or unsanctioned. The words describe the rules of ranked play
  and no development lifecycle. The catalog holds this as `releaseClass`, where
  `scored` is sanctioned and `preview` is unsanctioned; its Zod schema validates
  it, and it is the only source the game reads. Changing it for an item is a
  data change, not a spec change. Stabilizers are a ship option and follow
  their ship. Sanctioned says nothing about whether a player has a part:
  availability to the player is a separate matter this contract does not
  define.
- **Setting.** `ExperimentalSettingSchema` in
  `packages/mode-a/src/lib/schemas/settings.ts` defines the per-device setting.
  `apps/web/src/lib/stores/ship-setup.ts` owns it alongside the active ship,
  stores it at `void-drift:experimental`, parses it on load, and reads a missing
  or invalid value as Off.
- **Control.** The Playground Switch lives in the [Hangar](../hangar/spec.md)
  opening. A valid Hangar [build link](../hangar/spec.md#build-links) can also
  enable Playground. The setting cannot change during a run.
- **Eligibility.** The [game contract](../spec.md) owns which runs are ranked;
  this contract supplies the Playground condition it reads. Firestore rules
  bound submitted data and cannot see the setting; the leaderboard stays casual
  and client-reported.
- **Wording.** The setting is named **Playground** and uses the shared binary
  Switch. “Scoring off” communicates the enabled run's consequence without a
  confirmation dialog. The two classes are named sanctioned and unsanctioned
  ([terms](../spec.md#terms)), and an unsanctioned part's marker reads
  “UNSANCTIONED”. How the marker looks is open.

The Plasma engine and [Plasma rifle](../plasma-rifle/spec.md) are sanctioned fittings. With Playground Off, either or both can be fitted to compatible mounts and flown in ranked Survival on an otherwise sanctioned build.

### Constraints

- **Mode A ship selection.** The Hangar chooser lists one Fighter tab. With
  Playground Off it offers Fighter Mk.1 (`fighter`); with Playground On it
  offers Fighter Mk.2 (`fighter-mk2`) in the same position instead. The other
  Fighter is not listed, even as unavailable. All other catalog ships stay
  listed in both settings. If a Fighter is active when the player uses the
  Playground Switch, the Fighter offered for the new setting becomes active
  immediately, without a second selection. In either direction, the incoming
  Fighter keeps the outgoing Fighter's currently fitted parts and option
  settings instead of restoring its own saved fitting. Any other active ship
  stays active. Build-link imports resolve the offered Fighter without
  performing this manual swap or copying an outgoing fitting.
- **Off, catalog.** Listed unsanctioned ships and unsanctioned parts remain
  visible in the Hangar but are unavailable in the ship and part choosers.
  Listed unsanctioned ship tabs use the shared unavailable state without a catalog badge; parts
  retain their catalog marker.
- **Off, active build.** If the active ship remains listed when Playground
  turns Off, it stays active. A build link can also make a compatible
  unsanctioned build active while Playground stays Off. In either case the
  active ship's tab is selected and is unavailable if the ship is unsanctioned.
  Unsanctioned fitted parts stay fitted, marked and disabled.
- **Off, launch.** While the active ship contains an unsanctioned ship or
  part, every flight launch is unavailable, from the title screen and from the
  Hangar. The title screen says why and leads to the Hangar. Launch becomes
  available as soon as the player picks a sanctioned ship whose fitted parts
  are all sanctioned, or removes the unsanctioned parts.
- **On, catalog.** Listed ships are selectable, and compatible parts other than
  the retired rail gun are fittable. A saved rail fitting remains visible,
  disabled and removable; it is still unsanctioned for launch eligibility.
  Listed ship tabs use the ordinary available state without a catalog badge;
  unsanctioned parts retain their marker.
- **World features.** Survival, Derelicts and Gauntlet use the shared seeded
  yellow-family solar system defined by the [system contract](../world/systems/spec.md)
  whether Playground is On or Off. Practice retains its fixed reference system.
  Playground does not enable other world experiments automatically; each mode's
  contract defines its selection. The Playground value is captured in validated
  flight settings at launch and retained for reset and replay.
- **On, runs.** No run is scored. In a Survival run the flight screen shows the
  time and, where the running score would be, the scoring-off notice. Run
  complete shows the time survived and `Unranked` in place of the score,
  offers no Save Score, and never calls submission.
- **Run status.** The title screen uses the red status slot below the menu
  panel, above the decorative ship. With Playground On it reads “PLAYGROUND
  ACTIVE” and “UNRANKED PLAY” on separate lines. With Playground Off and an
  unsanctioned active build, it reads “PLAYGROUND OFF” and “UNSANCTIONED
  BUILD” on separate lines. The blocked warning does not replace the title
  hints; their normal rotation behavior continues. These indications are absent
  with Off and a sanctioned build. The shared `PlaygroundStatus.svelte` owns
  the copy and red text treatment. In the Hangar, its Playground On status
  appears to the left of the launch actions without changing the header.
  The same shared status shows the blocked copy there with Off and an
  unsanctioned build; Off with an eligible build shows no notice.
  Individual catalog-item markers are a separate concern.
- **Persistence.** The Playground setting is kept on this device across
  visits; a fresh device starts Off. The [active ship](../active-ship/spec.md)
  owns how the ship and its fitting are kept.
- **Leaderboard.** The setting alone keeps unsanctioned content off the board:
  with it Off only sanctioned ships and parts fly, and with it On nothing is
  submitted. The [scores contract](../scores/spec.md) accepts any ship and
  keeps no list of sanctioned ones.

## Contract

### Definition of Done

- E1: Every `CHASSIS` and `PARTS` entry is either sanctioned or unsanctioned, the
  catalog schema rejects an entry without one, and no consumer keeps its own
  list of sanctioned or unsanctioned items.
- E2: The Playground setting is defined by a Zod schema, survives a page
  reload, and reads as Off when the stored value is missing or invalid.
- E3: With Playground Off, listed unsanctioned ships have unavailable tabs and
  unsanctioned parts have catalog markers. Neither can be selected or fitted by
  pointer or keyboard.
- E4: Turning Playground Off with an unsanctioned active build whose ship
  remains listed keeps the build active. Unsanctioned content retains the
  unavailable or disabled states above, and every flight launch is unavailable
  from the title screen and the Hangar.
- E5: In that state the title screen explains why launch is unavailable and
  offers the Hangar; choosing a sanctioned ship with only sanctioned parts, or
  removing the unsanctioned parts, makes launch available again.
- E6: With Playground On, listed ships are selectable and compatible parts
  other than the retired rail gun are fittable, with ordinary ship tabs and
  marked unsanctioned parts.
- E7: With Playground On, a Survival run shows the time and the
  scoring-off notice in place of the score in flight, and the time and `Unranked` on run complete,
  shows no Save Score, and never calls score submission, even when every fitted
  item is sanctioned.
- E8: Before starting a new game, the title status slot shows “PLAYGROUND
  ACTIVE” and “UNRANKED PLAY” when Playground is On, or “PLAYGROUND OFF”
  and “UNSANCTIONED BUILD” when Playground is Off and the active build is
  unsanctioned. It is separate from the PRESS START control group. The blocked
  warning does not replace or interrupt the title hints' normal rotation. In
  the Hangar, the On or blocked status appears left of the launch actions without changing
  the header.
- E9: The Hangar Switch changes the setting manually. A valid build link can
  enable it as defined by Hangar; choosing ships in the chooser, fitting parts
  in the part chooser and flying runs leave it unchanged.
- E10: No saved score carries an unsanctioned ship or part, and neither
  the score schema nor `firestore.rules` keeps a list of sanctioned ships.
- E11: Item-marker presentation is settled on a live
  prototype. Playground is the setting name, and title run status distinguishes
  Playground play from ranked play.
- E12: Survival uses the deterministic yellow-family star for its seed whether
  Playground is On or Off. Playground changes ranking eligibility, not solar
  system generation. Reset and replay retain the captured world-feature
  selection.

### Regression guardrails

- The catalog data is the only source of sanctioned versus
  unsanctioned; screens, launch gates and submission all read it.
- With Playground Off, no run that starts carries an unsanctioned ship or
  part.
- With Playground On, no run shows a score or reaches score submission.
- Outside the active Fighter exchange, turning Playground Off never deletes
  or changes a chassis's saved fitting.
- Every Survival run shows its time, whatever the setting.
- The setting never changes during a run, and changing it never alters a run
  already in progress or the simulation's replay.
- Practice and Derelicts runs stay unranked whatever the setting.

### Scenarios

```gherkin
Feature: Playground

  Scenario: Sanctioned play is ranked
    Given Playground is Off
    And the active ship and all its fitted parts are sanctioned
    When I start a Survival run and complete it
    Then I can see my score
    And I can save it to the leaderboard

  Scenario: Ranked plasma fitting
    Given Playground is Off and my active Wasp has a sanctioned fitting
    When I fit a Plasma rear engine and a Plasma rifle in a wing equipment slot
    And launch Survival
    Then the run is ranked and the saved fitting includes both plasma parts

  Scenario: The Fighter tab offers one chassis at a time
    Given I am in the Hangar with the Wasp active and Playground Off
    When I view the ship chooser
    Then the Fighter tab offers Mk.1 and Mk.2 has no tab
    When I turn Playground On
    Then that tab offers Mk.2 instead and Mk.1 has no tab
    And the Wasp stays active
    When I turn Playground Off
    Then the Fighter tab offers Mk.1 again and Mk.2 has no tab
    And the Wasp stays active

  Scenario: The active Fighter follows the Playground setting
    Given I am in the Hangar with Fighter Mk.1 active and Playground Off
    And Mk.1 has a plasma rifle fitted and ion stabilizers on
    And Mk.2's saved fitting differs from Mk.1's current fitting
    When I turn Playground On
    Then Fighter Mk.2 becomes active immediately without another selection
    And the Hangar shows the plasma rifle still fitted and ion stabilizers still on
    When I replace the plasma rifle with a light ion cannon and turn ion stabilizers off
    And I turn Playground Off
    Then Fighter Mk.1 becomes active immediately without another selection
    And the Hangar shows the light ion cannon fitted instead of the plasma rifle and ion stabilizers still off

  Scenario: Unsanctioned content is locked while Off
    Given Playground is Off
    When I open the Hangar
    Then listed unsanctioned ship tabs are unavailable and unsanctioned parts show the catalog marker
    And I cannot select or fit them through the choosers

  Scenario: Turning Off blocks launch until the build is sanctioned
    Given Playground is On
    And the active ship is not a Fighter and has an unsanctioned part fitted
    When I turn Playground Off
    Then the part stays fitted, marked and disabled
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
    Then the flight screen shows my time and the scoring-off notice, and no score
    When the run ends
    Then run complete shows my time and `Unranked`, and no score
    And no Save Score is offered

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

**Open decisions**

- **Marker:** how an unsanctioned part is marked in the Hangar, explored in
  the [part-rows study](../../../../apps/web/src/content/lab/studies/part-rows-2026-11-11.mdx).

The Hangar keeps unsanctioned parts after sanctioned parts. Unfitted parts
with Playground Off fade to quarter strength; a forbidden fitted part instead
keeps a red frame, a faint red fill and the sanction band until removed or
replaced. The [Hangar contract](../hangar/spec.md) defines the card states.
