---
generated:
  by: anthropic/claude-fable-5-2
  at: "2026-12-07T16:46:58Z"
verified: []
---

# Epic: Factory Repair, Part Four — A path for untangling

Draft from the designer's conversation of 2026-12-07. No human has verified it.
Each section says whether it holds the designer's direction, an observation or a
proposal.

## Goal

Establish the mechanism by which the code's structure converges on the stated
architecture, one touched component at a time.

The spec gate is the model: it warns, work continues, and coverage rises as
specs are touched. This epic gives code structure the same kind of path. It
does not reorganise the codebase in one move, and it can succeed before most of
the code has moved.

## Why

Direction from the designer:

- Agents get lost. They do not understand how the project is structured, so
  they cannot tell where a change belongs.
- Changes do not stay with one owner. A change to a design study runs checks
  for the whole codebase.
- `AGENTS.md`, `docs/ARCHITECTURE.md` and the specs document the structure
  badly. Specs can carry a human verification and still say too little.
- Old and new legacy mix. The project was built to carry legacy on purpose;
  the repair is a way to work it down, not a clean-up.

## The structure to converge on

Direction from the designer, 2026-12-07. Root specs own the detail once they
state it.

| Owner | Holds |
| --- | --- |
| Core | The game: everything that game modes share. For example, ship code in `packages/core/src/ships` and ship artwork in `packages/core/assets/ships` |
| Mode A | The single-player game shell |
| Mode B | The two-player game shell, planned. Later modes follow the same pattern |
| Lab | Game development tools |
| Studies | Their own package and collection. A study holds its own material or borrows from the Lab and the game. Studies have no tests of their own |
| Design system, ShipCAD, application shell | As their root specs state |

## Where the repository stands

Observed at `72c283b2` on 2026-12-07 by the generating agent.

| Subject | Observation |
| --- | --- |
| `packages/core` | 7,244 lines: physics, camera, input, rendering foundations |
| `packages/mode-a` | 31,387 lines: simulation, ships, parts, artwork, salvage, enemy AI and targeting beside the single-player rules. 130 files sit flat in `src/lib` |
| [Architecture](../../ARCHITECTURE.md) | Human-verified on 2026-11-29. States that game packages own their simulation and rules, which matches the code and not the table above |
| `AGENTS.md` context map | Describes `mode-a` as "Game rules, ships, simulation" |
| Studies | Live in `apps/web`. The game's planet loader, one Lab component, one Lab test and 16 review pages import from study folders |
| [Check selection](../../../scripts/verify-selection.mjs) | Separates documents from everything else. A study page selects type checks and every unit test |

## The path

Direction from the designer; the wording is the generating agent's.

A change that touches a game component follows these steps:

1. Decide whether game modes share the component. If they do, it belongs to
   core.
2. Revise the spec tree first, so the component's spec sits under its owner.
   The revision gets a spec review and a human verification.
3. Move the code to match the spec.

Each move raises quality as a side effect, because nothing reaches core without
a reviewed spec. Documenting the path and making it routine is worth doing even
if little code moves.

## What success looks like

Proposal. These are the outcomes the epic exists for. The designer closes it by
judging them, not by counting tasks or lines moved.

- **The code's structure is legible.** An agent knows where a change belongs
  by reading the code's own layout: its packages, folders and dependency
  directions. Without that there is no architecture. The designer no longer
  explains the structure before the work can start.
- **Work stays where it belongs.** A change lives with one owner, and what it
  costs to check and review follows that owner, not the whole codebase.
- **Ordinary work improves the structure.** Each task that touches misplaced
  code leaves it closer to its owner. No one schedules a reorganisation.
- **Core becomes the game.** What the modes share comes to live in core with a
  reviewed spec, so a second mode can be built on core without reaching into
  the first.

Documents that never drift are not an outcome. Code is the contract; a living
spec is the best current understanding of intent, and it drifts. Documents
point at the structure; the code carries it.

## Out of scope

- Moving all shared game code to core, or any fixed share of it.
- Weekly harness repair from the close-loop reports, including commit duration.
- Test pruning, which the test KonMari skills own.
- Tools supplied by FAB.
- Changes to game behaviour, `CHALLENGE` or `firestore.rules`.

## Candidate work

None is a condition for closing.

- Correct the architecture document, the game root spec and the `AGENTS.md`
  context map to state the structure.
- Write the path into the documents and skills that agents read before a game
  change.
- Walk the path with a first component.
- Report wrong-owner code as a warning whose count falls, as the spec gate
  does for specs.
- Select checks by owner, so that a study change runs no tests.
- Move Studies into their own package.
- Move the flight viewport out of the application shell.

## Collateral

Clean-up that other work ran into and logged here. An entry records the mess
and where the designer expects the code to live; it is not scheduled.

### The Fighter drawing

Logged 2026-12-08 from the Advance Fighter Mk.2 study, which had to ask
whether the Mk.1 drawing survives the Mk.2 taking the `fighter` id.

Direction from the designer: ship code belongs in `packages/core/src/ships`
and ship artwork in `packages/core/assets/ships`. Ships take their colours
from the Design system's colour ramps, not from another ship.

Observed at `72c283b2`:

| Subject | Observation |
| --- | --- |
| Location | The Mk.1 is `FIGHTER` in [`fighter.ts`](../../../packages/mode-a/src/lib/fighter.ts), in Mode A. Neither core directory exists |
| Contents | One object holds the drawing (hull, facets, ridge, cockpit), flight tuning (`turnResponse`, `angle`) and the mount layout |
| Readers | Nine Mode A modules import it: `wasp`, `scout`, `cruiser`, `fiddler-form`, `ahk-art`, `build-renderer`, `cockpit-material`, `stabilizers` and `schemas/loadout` |
| Colour | Other ships read the Fighter's `facets` list for their colours. Of the nine readers, only `ahk-art` also imports the Design system |
| Size | The A/H-K's drawn size comes from the Fighter's `width` |
| Studies | Closed studies call the game's drawing code and show whatever the `fighter` id draws that day |

The study's own decision, whether the Mk.1 data keeps a name of its own, stays
with the study.

## Open questions

1. Where does the path's rule live? `AGENTS.md` changes only on the designer's
   instruction.
2. Does the same path serve the other owners, such as study material in the
   shell, or is it specific to Mode A and core?
3. If a check reports wrong-owner code, how does it decide that a component is
   shared before a spec says so?
4. Which verified spec shows the "says too little" problem? One example shows
   what the spec review in step 2 of the path should catch.
5. Is the epic open-ended, or does it set a nearer horizon first?
