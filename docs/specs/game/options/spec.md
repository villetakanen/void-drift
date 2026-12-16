---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-16T07:44:24Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-16T07:46:30Z"
---

# Options

## Context

Options remembers preferences in this browser so players do not have to set
up the game on every visit. Experimental flight sound requires opt-in so a
first visit or an upgrade does not introduce sound the player did not choose.

## Blueprint

### Architecture

- [SettingsSchema](../../../../packages/mode-a/src/lib/schemas/settings.ts)
  defines and validates settings and their defaults. Add a setting there before
  any consumer reads it. The schema holds no ship choice: [Active ship](../active-ship/spec.md)
  owns which ship flies, and [Playground](../playground/spec.md) owns its own
  setting. Options stores neither.
- The [settings store](../../../../apps/web/src/lib/stores/settings.ts) is the
  single store for Options. It parses stored settings through the schema on load.
  Consumers read the store, not browser storage directly.
- The [`/settings` page](../../../../apps/web/src/pages/settings.astro) mounts
  [Options](../../../../apps/web/src/components/Settings.svelte) as a nonmodal
  menu with ordinary keyboard navigation and no focus trap. Options owns the
  content; the shared [game field backdrop](../../design-system/game-field-backdrop/spec.md)
  owns the generated field and scrim used here, on the title screen and on Top Scores.

### Constraints

#### Controls

| Section | Setting | Default | Effect |
| --- | --- | --- | --- |
| Controls | Invert controls | [Schema default](../../../../packages/mode-a/src/lib/schemas/settings.ts) | [Controls](../controls/spec.md) applies the left/right swap to the next flight input. |
| Camera | Speed camera | Off | In Mode A, Off selects [Target Camera](../camera/target-camera/spec.md); On selects [Speed camera](../camera/speed-camera/spec.md). |
| Display | Combat HUD | On | Controls [flight contact cues](../render/flight-contacts/spec.md) in all playable flight modes. |
| Sound | Sound (experimental) | Off | The group's only switch. On opts in to both Ion engine voices and hull resonance; Off opts out of both. The [ship voice model](../../core/sound/spec.md) governs what plays and how changes take effect during flight. |

Use the shared binary [Switch](../../design-system/choices/spec.md#blueprint)
for Speed camera, Combat HUD and Sound (experimental). Every setting works
with pointer, keyboard and touch. Each control uses the setting name as its
accessible name and its supporting copy as its accessible description.

Speed camera is controllable only in Options; the in-flight **ZOOM** readout is
passive. The camera choice is independent of Playground and scoring. Turning
Combat HUD off leaves hull, power, score, flight controls and camera framing
available independently of contact cues.

#### Navigation

| Entry | Options URL | Footer label | Footer destination |
| --- | --- | --- | --- |
| Title screen or [Pause](../dialogs/spec.md#pause-content-boundary) | `/settings` | Return to title screen | `/` |
| Hangar | `/settings?from=hangar` | Return to Hangar | `/hangar` |

Pause has no settings controls; its **Settings** action opens Options.
Only explicit `from=hangar` selects the Hangar return. Missing or unknown
context returns to the title screen. Neither a supplied return URL nor browser
history sets the destination. The linked logo always targets `/`. The Hangar
round trip preserves the active ship, fitting and saved preferences. Restoring
the selected slot or Plan/View is outside this navigation contract.

#### Applying and storing choices

- Changes take effect without saving manually or restarting a run. Choices
  persist in this browser across reloads and visits.
- Missing or invalid stored values use the default. Without browser storage,
  the game starts with defaults and stays playable. Changes work in memory even
  when they cannot persist for another visit.
- When stored settings lack Speed camera, keep any valid Invert controls
  choice. When they lack Combat HUD or Sound (experimental), keep the other
  valid choices.
- On a fresh install or an upgrade without an explicitly saved sound choice,
  sound stays Off until the player opts in through Options. Keep explicit On
  and Off choices across visits and upgrades. Neither 0.9 nor any scheduled
  release changes the default or opts players in. A different default requires
  a separate decision.
- Preferences leave replay unchanged: the same replay inputs reach the
  simulation regardless of the player's choices.

## Scenarios

```gherkin
Feature: Options

  Scenario: Return to the Hangar after changing a preference
    Given I opened Options from the Hangar with a fitted active ship
    When I change a preference and reload Options
    Then the preference is kept and Return to Hangar still targets /hangar
    When I activate Return to Hangar
    Then the Hangar shows the active ship and fitting I left

  Scenario: Unknown context cannot override the title return
    Given an Options URL with an unknown from value and a supplied return URL
    When I open it after visiting the Hangar
    Then the footer reads Return to title screen and targets /

  Scenario: The logo returns to the title even in Hangar context
    Given Options is open at /settings?from=hangar
    When I activate the Void Drift logo
    Then the title screen opens

  Scenario: Invert controls changes which engines the inputs fire
    Given I am in Options
    When I change Invert controls and start a flight
    Then my left and right inputs fire the swapped engines
    When I reload the game and reopen Options
    Then Invert controls is as I left it

  Scenario: Speed camera selects Mode A framing
    Given the default settings
    When I start a Mode A flight
    Then the flight uses Target Camera
    When I turn Speed camera On in Options and start another flight
    Then the flight uses Speed camera

  Scenario: Combat HUD defaults On and remembers Off
    Given my saved settings have no Combat HUD value
    When I open Options
    Then Combat HUD is On and my other choices are unchanged
    When I turn Combat HUD Off and reload Options
    Then the switch is Off
    When I start a flight
    Then the ordinary deck appears without flight contact cues

  Scenario: A fresh browser starts with sound Off
    Given I have no saved settings
    When I open Options and start a flight without changing Sound (experimental)
    Then the switch is Off and the flight is silent even when my Ion engines deliver thrust

  Scenario: An upgrade without sound opt-in keeps existing choices
    Given I have saved Invert controls, Speed camera and Combat HUD choices but no saved Sound (experimental) choice
    When I open Options after an upgrade and start a flight without changing sound
    Then Sound (experimental) is Off and my saved choices are unchanged
    And the flight is silent even when my Ion engines deliver thrust

  Scenario: Explicit sound choices persist
    Given Sound (experimental) is Off
    When I turn it On and reload Options
    Then it is still On
    When I turn it Off and reload Options
    Then it is still Off

  Scenario: Corrupted settings do not block flight
    Given the stored settings are not valid
    When I load the game
    Then the settings are the defaults and I can play

  Scenario: Options renders the shared backdrop
    Given the title screen and Top Scores use the shared game field backdrop
    When I open Options
    Then it shows the same backdrop composition
```
