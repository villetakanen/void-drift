---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-17T12:06:57Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-17T12:24:54Z"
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
- **Playground:** the [setting](playground/spec.md) that governs access to
  unsanctioned ships and parts. Playground owns the switch, catalog and ship tuning.
- **Sanctioned, unsanctioned:** whether the rules of ranked play admit a ship
  or a part.
- **Available, unavailable:** whether the player has a ship or a part. These
  words are kept for that meaning and are not used for sanctioning.
- **Ranked, unranked:** whether a run counts. A ranked run's number is its
  score.
- **Ruleset:** the named seasonal contract for [ranked Survival](survival/spec.md#constraints).
  Controls are not part of a ruleset.
- **Client:** a build of the game that players run, such as the web game or
  an installed app. A client carries at most one seasonal ruleset.

### Architecture

- `@void-drift/mode-a` owns the fixed 60 Hz simulation, Mode A rules and Svelte
  screens: `FlightDeck`, `TitleScreen`, `ShipBuilder`, `Leaderboard`, `Settings`
  and `GameOver`. [Flight schemas](../../../packages/mode-a/src/lib/schemas/flight.ts)
  validate flight settings and replay inputs.
  Rendering reads simulation state and writes none.
- The game boundary owns the shared flight viewport: `GameField`, `FlightLayers`,
  `FlightSky`, `Canvas`, `Controls`, `FlightContacts` and `TurbulentBloomFilter`.
  It exports them through a public game package entry point so game packages and
  the Lab can compose flight rendering and input without importing the
  [Web shell](../web/spec.md).
- The game and the Lab share the simulation, camera, configuration and drawing code.
- The Lab is not part of the game. It holds game-designer tools that reuse game systems where they need them. Game specs describe the game only: they place no rule on the Lab, and nothing in them is changed by what the Lab does. The [Lab spec](../lab/spec.md) owns its own constraints.
- Shared contracts: [Ships](../core/ships/spec.md), [Ship voice model](../core/sound/spec.md), [Derelict](../core/derelict/spec.md).
- This contract maps the game and defines its shared launch, return, replay,
  results and score-submission boundaries:
  - **Flight screen:** [game screen](game-screen/spec.md) governs Mode A coverage and recovery using Core's [flight suitability](../core/flight-suitability/spec.md) assessment and the design system's [viewport notice](../design-system/viewport-notice/spec.md). See also [render](render/spec.md), [camera](../core/camera/spec.md), [controls](controls/spec.md), [dialogs](dialogs/spec.md) and [game over](game-over/spec.md).
  - **Current Mode A modes:** [Survival](survival/spec.md) is the main game;
    [Practice](test-flight/spec.md), [Derelicts](derelicts/spec.md) and
    [Gauntlet](gauntlet/spec.md) are distinct modes. Gauntlet is an experimental
    combat encounter, not a template for other modes. See
    [Controls](controls/spec.md#automatic-weapons-command) for weapons command availability in flight.
  - **Launch and ships:** [title screen](landing-page/spec.md), [Hangar](hangar/spec.md), [active ship](active-ship/spec.md), [Playground](playground/spec.md), [parts](parts/spec.md)
  - **World:** Mode A's [world contract](world/spec.md) selects the run's world
    profile and defines the Practice preset. Core defines shared arena geometry
    and [system generation](../core/world/systems/spec.md), including [stars](../core/world/star/spec.md),
    [planets](../core/world/planets/spec.md) and [gravity](../core/world/gravity-field/spec.md).
    Mode A applies its own arrival and encounter rules to the selected geometry.
  - **Scores and options:** [scores](scores/spec.md), [options](options/spec.md), [browser error reporting](browser-error-reporting/spec.md)
  - **Effects:** [FX](render/effects/spec.md)

### Constraints

- **Mode A flight settings:** `FlightSettingsSchema` accepts only `survival`,
  `practice`, `derelicts` and `gauntlet` as explicit modes. An explicit mode
  takes precedence over legacy `testFlight`. With no mode, `testFlight: true`
  resolves to Practice; otherwise the fallback is Survival.
- **Launch and return:** a run starts from the title screen or the Hangar, independently of its mode. Launch requires suitable flight space. Abort and game over target the original launch source, with entry governed by the [Game Screen](game-screen/spec.md).
- **Fresh runs:** each mode starts its runs without derelicts, fragments or
  energy cells. The mode controls any subsequent arrivals.
- **Active ship at launch:** [PRESS START](landing-page/spec.md#constraints)
  launches Survival. It and every other launch fly the
  [active ship](active-ship/spec.md) in its fitting. The Hangar owns ship choice.
- **Ship identity:** the roster ID identifies the ship; the short name is a display label. Short names need not be unique, and lowercasing a short name need not yield its roster ID. The Fighter Mk.1 keeps the ID `fighter`; the Fighter Mk.2 ID is `fighter-mk2`. The exact short name for both is `Fighter`. [Fittings](active-ship/spec.md#architecture) stay keyed by roster ID, and [saved scores](scores/spec.md#constraints) stay keyed by ruleset, player and roster ID, not by short name.
- **Survival launch:** see [Survival's launch and ruleset selection](survival/spec.md#scenarios)
  for ranked and unranked launches from the title screen and the Hangar.
- **Score submission:** ranked runs are scored and can be saved to the shared
  board. Unranked runs have no score and cannot submit. [Scores](scores/spec.md#constraints)
  owns score storage, board behavior and lifetime, and the historical 0.7.5 exception.
- **Replay:** identical validated settings and inputs reproduce the same world state, step for step.
- **Offline:** without Firebase the game stays fully playable, and score features explain why they are unavailable.
- **Version labels:** the title screen and the leaderboard show the web package version, which is separate from the ruleset name.
- **Run complete:** see [Game over](game-over/spec.md#constraints) for mode-specific
  results. An unranked run shows `Unranked` and no Save Score. A loss shows its
  cause as a tag. The dialog shows one vertical action group. On a ranked run,
  Save Score is primary when submission is available, and the dialog says why
  when it is not. Retry launches a fresh flight and requires suitable flight
  space; it is secondary on ranked results and primary on unranked results.
  The launch-source action stays usable and is secondary.
  [Practice](test-flight/spec.md#constraints) has no run complete.

## Contract

### Definition of Done

- On Abort or game-over return, a run launched from the title screen or the
  Hangar targets that screen without a page reload.
- No unranked run offers Save Score or calls score submission.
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

- The client determines ranking. Launch source is independent of mode, ship
  and ranking; PRESS START and the Hangar launch the same active ship.
- Practice, Derelicts and Gauntlet are unscored and do not alter Survival scoring.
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

Scenario: Ship arrival uses the selected warp boundary
  Given Mode A starts a player or hostile ship arrival
  When it places the arriving ship in the selected system
  Then the ship starts 20 u inside the warp boundary at 600 u/s on an inward course

Scenario: Activate an arriving hostile
  Given a hostile ship is arriving in the selected system
  When it reaches the position 50 u inside the warp boundary
  Then it remains arriving
  When it moves closer to the center than that position
  Then it becomes active

Scenario: PRESS START
  Given the player chose a ship eligible to launch in the Hangar and returned to the title screen
  When the player activates PRESS START
  Then a Survival run starts with that ship in its Hangar fitting
  And the run gets a fresh random seed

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

Scenario: An unranked run cannot submit a score
  Given an unranked run in progress
  When it ends with a result
  Then run complete shows `Unranked` and no Save Score
  And no score is submitted

Scenario: Firebase absent
  Given Firebase is not configured
  When the player starts and finishes a run
  Then the run plays and returns normally
  When the player opens Top Scores
  Then it explains that shared scores are unavailable
```
