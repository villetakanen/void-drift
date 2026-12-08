# Field the Advance Fighter Mk.2 as a preview ship

Unlike the tasks it builds on, this is a product change: the first point where a player can fly the Mk.2. It is not factory repair, so it does not claim to walk the [Factory Repair 4 path](../../docs/epics/factory-repair-4/work-package.md#the-path); it uses what those tasks leave in Core. Its discovery source is the [Advance Fighter Mk.2 study](../../apps/web/src/content/lab/studies/advance-fighter-mk2-2026-12-07.mdx) (02.4 stabilizer placements, 02.7 slot placements, part 03 "Fit the game", part 04 "When it replaces the Fighter" and "Specs that would change"). The study is discovery and defines nothing: the specs decide, its figures and proposals are inputs to the spec discussion, and where it and a verified spec disagree the spec stands. Adopting any study proposal here is the designer's decision, written into a spec first ([root `CLAUDE.md`](../../CLAUDE.md), ASK rules).

The study proposes that until release 0.8.0 the Mk.1 stays the Fighter in every mode and the Mk.2 is flyable with Playground on only; from 0.8.0 the Mk.2 replaces it under a new ruleset. This ticket covers the first half.

Each chassis has a `releaseClass` of `scored` or `preview` in [`schemas/loadout.ts`](../../packages/mode-a/src/lib/schemas/loadout.ts); the Fiddler is `preview` today. The [Playground spec](../../docs/specs/game/experimental/spec.md#architecture) names `preview` "unsanctioned". With Playground Off, [`ShipBuilder.svelte`](../../apps/web/src/components/ShipBuilder.svelte) makes an unsanctioned ship's tab unavailable and blocks launch unless `isScoredEligible` holds, and [`FlightDeck.svelte`](../../apps/web/src/components/FlightDeck.svelte) ranks a run only with Playground Off and an eligible loadout. So "preview and Playground On" is one mechanism, not two; whether to use it for the Mk.2 is still a Phase 1 decision. Saved ships and scores hold the chassis id ([`highscore.ts`](../../packages/mode-a/src/schemas/highscore.ts)). Task 0005 lets two ids share a short name, so the Mk.2 can carry the short name "Fighter" beside `fighter` ([`config.ts`](../../packages/mode-a/src/lib/config.ts), [ship profile schema](../../packages/mode-a/src/lib/schemas/ship-profile.ts)). The Hangar's stabilizer note is fixed text for one pair ("0.22 Light-ion thrust · 0.25 Light-ion energy while firing", [`ShipBuilder.svelte:326`](../../apps/web/src/components/ShipBuilder.svelte)). `CHALLENGE` and `firestore.rules` challenge names change only in a production release.

## Phase 1: Spec

Decisions the specs must state; this ticket decides none, and the study's figure is the starting proposal for each:

- Whether the Mk.2 is wanted as a preview ship before 0.8.0 at all, and by which mechanism it stays unranked.
- Its id, given the shared short name "Fighter", and its long name and trait line (study part 03: "Advance X-F Interceptor Mk.2"; "The Angry Triangle, sharpened.").
- Its six mount positions (study 02.7) and its two stabilizer pairs (study 02.4), optional behind one Hangar choice, drawing double.
- Its mass, base speed and turning inertia (study: held at the Fighter Mk.1's values).
- Its contact radius, which the study did not compute for the Mk.2's mounts.
- Its starter fitting, and what the Hangar says about stabilizer energy for two pairs.
- Whether the [Drone Launcher spec](../../docs/specs/game/drone-launcher/spec.md)'s figures against the starter Fighter (628 u/s² and 203°/s²) need a second figure.
- Which visor it carries ([task 0011](0011-advance-visor-mk2-master.md)) and the [cockpit catalogue](../../docs/specs/design-system/cockpits/spec.md)'s sentence "Catalog availability does not assign Mk.2 to a ship".

Specs likely touched: [ships](../../docs/specs/core/ships/spec.md), [Hangar](../../docs/specs/game/hangar/spec.md), cockpits, Drone Launcher, [scores](../../docs/specs/game/scores/spec.md), [Playground](../../docs/specs/game/experimental/spec.md).

Acceptance:

- Each decision is written in a named spec under `docs/specs/`. A decision that needs no spec change is listed in the hand-off with the reason.
- Substantive spec changes went through the `spec-writer` agent.
- Each revised spec carries a human `verified` entry dated after its revision before Phase 2 starts.
- `pnpm check:specs` passes.

## Phase 2: Implement

- Zod schemas change before data: the ship id set, chassis table and saved-fitting shapes accept the Mk.2, and external inputs are still parsed.
- A Mk.2 chassis definition in `packages/core/src/ships/` holds the specified mounts and stabilizer pairs. Mode A's roster has a Mk.2 entry built from it with the specified id, names and trait.
- A player can select the Mk.2 in the Hangar, fit it and fly it, by keyboard and by iPad landscape touch. It draws the [task 0009](0009-mk2-hull-drawing-in-core.md) hull and the task 0011 visor, with engines, weapons and stabilizer slits at the specified positions.
- With stabilizers on, both pairs fire together at twice one pair's draw; switching them off silences both. The Hangar's figures match the build flown.
- A run in the Mk.2 submits no ranked score. A unit or end-to-end test verifies it by the specified mechanism.
- The Mk.1 Fighter is unchanged: same id, fitting, figures, drawing and ranked status. Saved ships and scores need no migration. `CHALLENGE` and `firestore.rules` are unchanged.
- Each spec scenario added in Phase 1 has a test in the package that contains the code, named for the scenario.
- No lettering, chrome ramp or maker rename is included. The 0.8.0 replacement is a later task.

## Coordination

- Needs [task 0005](0005-fighter-chassis-definition.md) (definitions in Core, shared short name), [task 0006](0006-stabilizer-pairs-as-chassis-data.md) (two optional pairs), [task 0011](0011-advance-visor-mk2-master.md) and [task 0009](0009-mk2-hull-drawing-in-core.md).
- End-to-end tests go where [task 0004](0004-mode-a-end-to-end-tests.md) puts them.
