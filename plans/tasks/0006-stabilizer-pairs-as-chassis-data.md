# Make stabilizer pairs chassis data

A walk of [the Factory Repair 4 path](../../docs/epics/factory-repair-4/work-package.md#the-path), prompted by the [Advance Fighter Mk.2 study](../../apps/web/src/content/lab/studies/advance-fighter-mk2-2026-12-07.mdx) (sections 02.4 to 02.6 and part 03 "Tensions"). The study is discovery and defines nothing: the specs decide, its figures and proposals are inputs to the spec discussion, and where it and a verified spec disagree the spec stands. It explored a player ship with two optional nose stabilizer pairs behind one Hangar choice, drawing double.

[`stabilizers.ts`](../../packages/mode-a/src/lib/stabilizers.ts) holds the stabilizer data in four forms: `AHK_STABILIZERS` (the A/H-K Mk.1's two fixed pairs), the Fighter's single pair at (34, 2.5) written inside `stabilizerMount`, percentages in `STABILIZER_PLACEMENTS` (Scout, Corvette), and `lhiStabilizers` (Wasp, Fiddler). Pair count and draw are chosen by comparing the chassis id with `"ahk-mk1"`, for example [`loadout.ts:646`](../../packages/mode-a/src/lib/schemas/loadout.ts), [`build-flight.ts:551`](../../packages/mode-a/src/lib/build-flight.ts) and [`build-renderer.ts:787`](../../packages/mode-a/src/lib/build-renderer.ts). The [ships spec](../../docs/specs/core/ships/spec.md) fixes each outlet's position and direction per chassis, and covers several built-in pairs firing together and charging per pair. It does not cover more than one optional pair behind one choice. The [Hangar spec](../../docs/specs/game/hangar/spec.md) keeps the choice per ship. The Wasp and Fiddler fire two pairs at one pair's draw; the A/H-K Mk.1 draws double.

## Phase 1: Spec

Decisions the specs must state; this ticket decides none:

- Whether a chassis may carry more than one optional pair, and whether one fitting value controls them together.
- Whether charging per pair is a property each chassis declares, with the Wasp's and Fiddler's single-pair price recorded as it is today.
- Whether an outlet's placement is stated as coordinates or derived from the hull outline, as the Scout's and Corvette's percentages are.
- Whether turning inertia is chassis data or derived from the outline. Today it is derived for some chassis and constant for the A/H-K Mk.1.
- Where the declaration lives: with the chassis definition in `packages/core/src/ships/` after [task 0005](0005-fighter-chassis-definition.md).

Acceptance:

- Each decision is written in a named spec under `docs/specs/`. Substantive changes go through the `spec-writer` agent.
- Each revised spec carries a human `verified` entry dated after its revision before Phase 2 starts.
- `pnpm check:specs` passes.
- A decision that needs no spec change is listed in the hand-off with the reason.

## Phase 2: Implement

- Every chassis declares its stabilizer pairs: position, force direction, optional or built-in, and whether it charges per pair. Schemas change before data shapes.
- Flight forces, slit and plume drawing, energy draw and Hangar estimates read that declaration. None selects pair count or draw by comparing a chassis id in `build-flight.ts`, `build-renderer.ts` or `schemas/loadout.ts`.
- Existing tests that pin the Fighter's one-pair output and turn figures, the Wasp's and Fiddler's figures and the A/H-K Mk.1's two-pair figures pass with unchanged expectations.
- A unit test declares a fixture chassis with two optional pairs that charges per pair. With stabilizers on, both pairs fire together at twice one pair's draw. With them off, neither fires.
- No ship in the game changes behaviour, and Hangar text for existing ships is unchanged. No Mk.2 chassis is added.

## Coordination

- Runs after [task 0005](0005-fighter-chassis-definition.md): both edit `stabilizers.ts` and `schemas/loadout.ts`.
- [Task 0007](0007-ahk-drawing-in-core.md) touches the A/H-K Mk.1's drawing, not its stabilizers.
