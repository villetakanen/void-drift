# Give the Fighter's chassis geometry one definition in Core

This task walks the [Factory Repair 4 path](../../docs/epics/factory-repair-4/work-package.md#the-path). Its discovery source is the [Advance Fighter Mk.2 study](../../apps/web/src/content/lab/studies/advance-fighter-mk2-2026-12-07.mdx). The study defines nothing: the specs decide, its figures and proposals are inputs to the spec discussion, and where it disagrees with a verified spec the spec stands. It found that the Mk.2 keeps the Fighter's six slots but moves them, which needs the Fighter's geometry in one place.

The [ships spec](../../docs/specs/core/ships/spec.md#architecture) puts ship definitions in [`packages/core/src/ships/`](../../packages/core/src/ships/) and has game modes define rosters from them. Core holds only the [Mk.1 drawing](../../packages/core/src/ships/fighter-mk1.ts). The Fighter's geometry sits in Mode A in four places: [`fighter.ts`](../../packages/mode-a/src/lib/fighter.ts) (side engine, arm, angle, turn response, hull mounts, length, width), the aft mounts in `buildMounts` in [`build-renderer.ts`](../../packages/mode-a/src/lib/build-renderer.ts), its contact radius near the end of that file, and the copy in the chassis table in [`schemas/loadout.ts`](../../packages/mode-a/src/lib/schemas/loadout.ts). The [ship profile schema](../../packages/mode-a/src/lib/schemas/ship-profile.ts) rejects a ship whose short name differs from its id.

## Phase 1: Spec

Decide, in the specs, none settled by this ticket except where marked:

- What a ship definition in Core contains (mounts, contact radius, flight tuning such as turn response and side-engine angle) and what stays in the mode's roster (identity, profile multipliers, starter fitting, release class).
- Designer direction, 8 December 2026: a ship's id does not have to equal its short name. Two ships may share the short name "Fighter", because one replaces the other everywhere in the app. Decide which spec states ship naming (the study notes no spec covers names, makers or trait lines) and write the rule there.
- The name of the Mk.1 definition in Core against the roster id `fighter`, given that saved ships and scores hold the chassis id.
- Whether other code may keep reading the Fighter's width for its own size, or must carry its own figure.

Acceptance:

- Each decision is written in a named spec under `docs/specs/`. Substantive changes go through the `spec-writer` agent.
- Each revised spec carries a human `verified` entry dated after its revision before Phase 2 starts.
- `pnpm check:specs` passes.
- A decision that needs no spec change is listed in the hand-off with the reason.

## Phase 2: Implement

- Core exposes one named Mk.1 chassis definition from `packages/core/src/ships/`, beside the Mk.1 drawing. It holds the side-engine, aft and hull mount positions and the contact radius. Mode A's `fighter` roster entry is built from it.
- No Fighter mount coordinate or radius literal remains in `build-renderer.ts`. `fighter.ts` holds no geometry, or no longer exists.
- The Zod schema changes before the data: it accepts a short name that differs from the id, following the Phase 1 rule, with a unit test for two ids sharing one short name.
- At the same fitting, the Fighter's mount positions, flight tuning, collision radius and drawing are unchanged. Existing tests that pin them pass with unchanged expectations.
- A saved loadout with chassis `fighter` still loads. `CHALLENGE` and `firestore.rules` are unchanged.
- Unit tests for the definition sit beside it in Core. Lab and study files that import `FIGHTER` still build.
- No Mk.2 definition is added. Stabilizer placement stays with task 0006.

## Coordination

- [Task 0006](0006-stabilizer-pairs-as-chassis-data.md) edits `stabilizers.ts` and `schemas/loadout.ts`. It runs after this task.
- [Task 0007](0007-ahk-drawing-in-core.md) removes the A/H-K drawing's dependence on the Fighter's width.
