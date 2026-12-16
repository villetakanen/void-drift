---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-16T09:32:18Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-16T11:00:44Z"
---

# Game

## Blueprint

### Context

Void Drift is a procedural space survival game played in the browser. A pilot flies a two-engine ship around a star, managing hull and power, and tries to survive as long as possible. Keyboard play on a laptop or desktop is the primary experience; iPad landscape touch plays the same game. Everything works without credentials, and shared scores are an optional, casual competition.

#### Terms

These are the game's words for its own things. Screens and contracts use them
with one meaning each.

- **Ship:** the body a player flies.
- **Slot:** a place on a ship where a part goes.
- **Slot type:** what a slot accepts. Engine, Weapon and Support each accept
  one kind of part. Hardpoint accepts a weapon or a support part. Universal
  accepts any part.
- **Part**, in full **ship part:** a thing fitted to a slot. A part is an
  engine, a weapon or a support part.
- **Fitted:** a part is fitted to a slot, and removed from it.
- **Fitting:** the parts fitted to one ship. A single part is never called a
  fitting.
- **Build:** a ship together with its fitting.
- **Active ship:** the ship the player has chosen to fly.
- **Linked:** connected so that one acts for all. Linked slots hold the same
  part: fitting one fits the others. Linked engines fire together.
- **Playground:** the [setting](playground/spec.md) that governs catalog access
  and makes every run unranked when On.
- **Sanctioned, unsanctioned:** whether the rules of ranked play admit a ship
  or a part.
- **Available, unavailable:** whether the player has a ship or a part. These
  words are kept for that meaning and are not used for sanctioning.
- **Ranked, unranked:** whether a run counts. A ranked run's number is its
  score.
- **Ruleset:** the simulation, its parameters, and the sanctioned ships and
  parts, taken together. A ruleset has a name, such as `ion-storm`, and one
  ranked board. Controls are not part of a ruleset.
- **Client:** a build of the game that players run, such as the web game or
  an installed app. A client carries at most one ruleset.

### Architecture

- `@void-drift/mode-a` owns the fixed 60 Hz simulation, Mode A rules and Svelte
  screens: `FlightDeck`, `TitleScreen`, `ShipBuilder`, `Leaderboard`, `Settings`
  and `GameOver`. `schemas/flight.ts` validates flight settings and replay inputs.
  Rendering reads simulation state and writes none.
- The game boundary owns the shared flight viewport: `GameField`, `FlightLayers`,
  `FlightSky`, `Canvas`, `Controls`, `FlightContacts` and `TurbulentBloomFilter`.
  It exports them through a public game package entry point so game packages and
  the Lab can compose flight rendering and input without importing the
  [Web shell](../web/spec.md).
- The game and the Lab share the simulation, camera, configuration and drawing code.
- The Lab is not part of the game. It holds game-designer tools that reuse game systems where they need them. Game specs describe the game only: they place no rule on the Lab, and nothing in them is changed by what the Lab does. The [Lab spec](../lab/spec.md) owns its own constraints.
- Shared contracts: [Ships](../core/ships/spec.md), [Ship voice model](../core/sound/spec.md), [Derelict](../core/derelict/spec.md).
- This contract owns the game as a whole: its modes, launch and return, replay, ranking eligibility and the scoring boundary. Child contracts own the parts:
  - **Flight screen:** [game screen](game-screen/spec.md) governs Mode A coverage and recovery using Core's [flight suitability](../core/flight-suitability/spec.md) assessment and the design system's [viewport notice](../design-system/viewport-notice/spec.md). See also [render](render/spec.md), [camera](camera/spec.md), [controls](controls/spec.md), [dialogs](dialogs/spec.md) and [game over](game-over/spec.md).
  - **Modes:** [Survival](survival/spec.md), [Practice](test-flight/spec.md), [Derelicts](derelicts/spec.md), [Gauntlet](gauntlet/spec.md). See [Controls](controls/spec.md#automatic-weapons-command) for weapons command availability in flight.
  - **Launch and ships:** [title screen](landing-page/spec.md), [Hangar](hangar/spec.md), [active ship](active-ship/spec.md), [Playground](playground/spec.md), [parts](parts/spec.md)
  - **World:** [star](world/star/spec.md), [gravity](world/gravity-field/spec.md)
  - **Scores and options:** [scores](scores/spec.md), [options](options/spec.md), [browser error reporting](browser-error-reporting/spec.md)
  - **Effects:** [FX](render/effects/spec.md)

### Constraints

- **Modes:** the game has four modes: Survival, Practice, Derelicts and Gauntlet. Survival is the full game and the only scored mode. Each other mode has its own purpose, stated in its own contract; none is a variant or a setting of another, and they are not merged. Gauntlet is an experimental combat encounter with scheduled arrivals described in [its contract](gauntlet/spec.md); it does not establish a future mode design. Flight settings name a mode: Survival, Practice, Derelicts or Gauntlet. A missing mode means Survival, and a legacy `testFlight: true` with no mode means Practice.
- **Launch and return:** a run starts from the title screen or the Hangar, independently of its mode. Launch requires suitable flight space. Abort and game over target the original launch source, with entry governed by the [Game Screen](game-screen/spec.md).
- **Fresh runs:** each mode starts its runs without derelicts, fragments or
  energy cells. The mode controls any subsequent arrivals.
- **PRESS START:** it launches a Survival run with the [active ship](active-ship/spec.md) in a fresh seeded G-class system. Every other launch flies the active ship too. The Hangar owns ship choice.
- **Ship identity:** the roster ID identifies the ship; the short name is a display label. Short names need not be unique, and lowercasing a short name need not yield its roster ID. The Fighter Mk.1 keeps the ID `fighter`; the Fighter Mk.2 ID is `fighter-mk2`. The exact short name for both is `Fighter`. [Fittings](active-ship/spec.md#architecture) stay keyed by roster ID, and [saved scores](scores/spec.md#constraints) stay keyed by ruleset, player and roster ID, not by short name.
- **Rulesets:** outside the [one-time 0.7.5 weapon reserve exception](scores/spec.md#constraints), a ruleset is fixed once it has a board. A change to the simulation, its parameters, or the sanctioned ships and parts that affects ranked Survival is a new ruleset with a new name and a new board. A client is ranked only when its Survival runs the named ruleset exactly, subject only to that exception; `CHALLENGE` in `packages/mode-a/src/schemas/highscore.ts` holds the name. Clients that carry the same name share its board, whatever their controls. A client reads and writes only that board. Boards do not close.
- **Ranked runs:** a Survival run under the client's ruleset, started from the title screen or the Hangar while [Playground](playground/spec.md) is Off, is scored and ranked. A Survival run while Playground is On is not scored: it shows its time in place of the score, and `Unranked` on run complete. Practice, Derelicts and Gauntlet have no score. Every run while Playground is On, and every Practice, Derelicts and Gauntlet run, is unranked and cannot submit.
- **Scores:** a ranked run can be saved to the shared board. The [scores contract](scores/spec.md) owns what is saved, the board and its rules.
- **Replay:** identical validated settings and inputs reproduce the same world state, step for step.
- **Offline:** without Firebase the game stays fully playable, and score features explain why they are unavailable.
- **Version labels:** the title screen and the leaderboard show the web package version, which is separate from the ruleset name.
- **Run complete:** a ranked Survival run shows its score as the hero value with the time survived beneath it; with Playground On it shows the time as the hero value. A run that is not ranked shows `Unranked`. The cause of the loss shows as a tag. The dialog shows one vertical action group. On a ranked run, Save Score is primary when submission is available, and the dialog says why when it is not; unranked runs show no Save Score. [Retry](game-over/spec.md) launches a fresh flight and requires suitable flight space; it is secondary on ranked results and primary on unranked results. The launch-source action stays usable and is secondary. Practice has no run complete.

## Contract

### Definition of Done

- `FlightSettingsSchema` resolves a missing mode to Survival and a
  `testFlight: true` with no mode to Practice, accepts only Survival, Practice,
  Derelicts and Gauntlet, and lets an explicit mode take precedence over `testFlight`.
- On Abort or game-over return, a run launched from the title screen or the
  Hangar targets that screen without a page reload.
- PRESS START launches Survival with the active ship, a fresh random seed,
  the arrival entry and a G-class star.
- Practice, Derelicts and Gauntlet runs show no Save Score and never call score
  submission.
- A Survival run launched from the Hangar with Playground Off is ranked
  like a title-screen run; with Playground On, no run shows a score or Save
  Score, and a Survival run shows its time, and `Unranked` on run complete.
- Two simulations given the same validated settings and replay inputs end
  with identical ship and world state; invalid replay input is rejected.
- With Firebase unconfigured, title and Hangar runs start, finish and return
  normally, and the leaderboard explains that shared scores are unavailable and
  offers Retry.
- With Firebase unconfigured, run complete explains why Save Score is
  unavailable.
- The title screen and the leaderboard show the web release version from
  `apps/web/package.json` (kept in sync with the workspace root `package.json`),
  independently of `CHALLENGE`.
- A ranked run complete shows one vertical action group with Save Score first,
  followed by Retry and the [launch-source action](game-over/spec.md).
- Every run complete presents Retry and the launch-source action; return does
  not require suitable flight space.
- Screens name ships, slots, slot types, parts, fittings, builds and runs by
  the terms above.

### Regression guardrails

- Ranking is decided by the client from mode and the Playground setting.
- Launch source is independent of mode, ship and ranking; PRESS START and the
  Hangar launch the same active ship.
- Only Survival has a score; Practice, Derelicts and Gauntlet show none, submit nothing
  and never alter Survival scoring.
- Rendering and effects read simulation state without changing it, so replay
  stays deterministic whatever is drawn.
- No score feature blocks starting, playing or finishing a run.

### Scenarios

```gherkin
Scenario: Fixed-step replay
  Given a fitted ship and validated flight settings
  When both engines fire for 120 fixed steps
  Then the ship has moved and its power has decreased
  When a fresh simulation replays the same settings and inputs
  Then its ship and world state equal the first run

Scenario: Legacy practice settings
  Given flight settings with testFlight true and no mode
  When they are validated
  Then the mode is Practice

Scenario: Missing mode
  Given flight settings with neither mode nor testFlight
  When they are validated
  Then the mode is Survival

Scenario: PRESS START
  Given Playground is Off
  And the player chose a ship in the Hangar and returned to the title screen
  When the player activates PRESS START
  Then a Survival run starts with that ship in its Hangar fitting
  And the star is G-class and the seed is fresh
  And the run is ranked

Scenario Outline: Return to the launch source
  Given a run launched from <source>
  When the player uses <action> in suitable flight space
  Then the player returns to <source>

  Examples:
    | source       | action           |
    | title screen | pause Abort      |
    | Hangar       | pause Abort      |
    | title screen | game-over Return |
    | Hangar       | game-over Hangar |

Scenario: Playground run is unscored
  Given Playground is On
  And a Survival run launched from the Hangar
  When the run ends
  Then run complete shows the time and `Unranked`
  And it shows no score and no Save Score
  And no score is submitted

Scenario: Firebase absent
  Given Firebase is not configured
  When the player starts and finishes a run
  Then the run plays and returns normally
  When the player opens Top Scores
  Then it explains that shared scores are unavailable
```
