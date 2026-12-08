---
generated:
  by: anthropic/claude-fable-5-2
  at: "2026-12-08T13:47:57Z"
verified: []
---

# Epic: Factory Repair, Part Four — A path for untangling

Draft from the designer's conversations of 2026-12-07 and 2026-12-08. No human
has verified it. Each section says whether it holds the designer's direction,
an observation or a proposal.

## Goal

Establish the mechanism by which the repository's structure converges on the
stated architecture, one touched component at a time. Structure covers code,
its specs and its tests.

The spec gate is the model: it warns, work continues, and coverage rises as
specs are touched. This epic gives structure the same kind of path. It does not
reorganise the codebase in one move, and it can succeed before most of the code
has moved.

## Why

Direction from the designer:

- Agents get lost. They do not understand how the project is structured, so
  they cannot tell where a change belongs.
- Changes do not stay in one package. A change to a design study runs checks
  for the whole codebase.
- `AGENTS.md`, `docs/ARCHITECTURE.md` and the specs document the structure
  badly. Specs can carry a human verification and still say too little.
- Old and new legacy mix. The project was built to carry legacy on purpose;
  the repair is a way to work it down, not a clean-up.
- The end-to-end suite was never reliable, and no effort went into finding out
  why. Harness rules accumulated to compensate.

## Vocabulary

Direction from the designer, 2026-12-08. This epic does not say that a package,
a skill or a task “owns” something. The word means a different thing for each,
and readers fill in their own meaning. It says where a thing is: which package
or folder contains the code, the spec or the test. The first draft used the
word throughout, and tests fell out of the epic's scope as a result.

## The structure to converge on

Direction from the designer, 2026-12-07 and 2026-12-08. Root specs state the
detail once they are written.

| Place | Contains |
| --- | --- |
| Core | The game: everything that game modes share. For example, ship code in `packages/core/src/ships` and ship artwork in `packages/core/assets/ships` |
| Mode A | The single-player game shell |
| Mode B | The two-player game shell, planned. Later modes follow the same pattern |
| Lab | Game development tools |
| Studies | A separate package and collection. A study holds its material or borrows from the Lab and the game. Studies have no tests |
| Design system, ShipCAD, application shell | As their root specs state |

A package contains the tests for its code:

| Test | Location | Verifies |
| --- | --- | --- |
| Unit | Beside the code it tests | The module |
| End-to-end | In the package | Named scenarios in that package's specs |
| Acceptance journeys that cross packages | Repository root | Open: see [question 6](#open-questions) |

A test that drives the application from outside does not import package source
into the test runner. Packages are consumed through Vite; a test that needs
production code runs it in the page.

## Where the repository stands

Observed at `72c283b2` on 2026-12-07 by the generating agent.

| Subject | Observation |
| --- | --- |
| `packages/core` | 7,244 lines: physics, camera, input, rendering foundations |
| `packages/mode-a` | 31,387 lines: simulation, ships, parts, artwork, salvage, enemy AI and targeting beside the single-player rules. 130 files sit flat in `src/lib` |
| [Architecture](../../ARCHITECTURE.md) | Human-verified on 2026-11-29. States that game packages hold their simulation and rules, which matches the code and not the table above |
| `AGENTS.md` context map | Describes `mode-a` as "Game rules, ships, simulation" |
| Studies | Live in `apps/web`. The game's planet loader, one Lab component, one Lab test and 16 review pages import from study folders |
| [Check selection](../../../scripts/verify-selection.mjs) | Separates documents from everything else. A study page selects type checks and every unit test |

Observed at `5e23244b` with the uncommitted
[Advance visor Mk.1 work](../../../plans/tasks/0002-aegis-visor-master.md) on
2026-12-08 by the generating agent.

| Subject | Observation |
| --- | --- |
| Browser journeys | 28 Playwright files sit in `tests/browser/` at the repository root, beside `tests/firebase/`, `tests/review/` and `tests/helpers/`. No package contains them |
| Runner imports | `scout`, `active-ship`, `alpha` and `builder` in `tests/browser/`, and `tests/helpers/competition-flight.ts`, import Mode A source into the Playwright runner, which runs in plain Node. The competition helper runs the production simulation there |
| Collection | Once Core imports an SVG master with `?raw`, those four files fail to load, and `playwright test --list` reports no tests for the whole suite |
| [Check selection](../../../scripts/verify-selection.mjs) | Selects the browser suite when a file under `tests/browser/` or `tests/helpers/` changes. A change to package source alone does not select it |
| Scenarios | The [2026-11-11 pruning review](../../reviews/2026-11-11-browser-test-konmari.md) kept the journeys as regression guards. Their titles do not name spec scenarios |

## The path

Direction from the designer; the wording is the generating agent's.

A change that touches a game component follows these steps:

1. Decide whether game modes share the component. If they do, it belongs in
   Core.
2. Revise the spec tree first, so the component's spec sits under the package
   that contains the component. The revision gets a spec review and a human
   verification.
3. Move the code to match the spec.
4. Put the tests that verify the spec's scenarios in the same package, moving
   or replacing the ones that sit elsewhere.

Each move raises quality as a side effect, because nothing reaches Core without
a reviewed spec. Documenting the path and making it routine is worth doing even
if little code moves.

## What success looks like

Proposal. These are the outcomes the epic exists for. The designer closes it by
judging them, not by counting tasks or lines moved.

- **The code's structure is legible.** An agent knows where a change belongs
  by reading the code's own layout: its packages, folders and dependency
  directions. Without that there is no architecture. The designer no longer
  explains the structure before the work can start.
- **Work stays where it belongs.** A change stays in one package, and what it
  costs to check and review follows that package, not the whole codebase.
- **Ordinary work improves the structure.** Each task that touches misplaced
  code or tests leaves them closer to where they belong. No one schedules a
  reorganisation.
- **Core becomes the game.** What the modes share comes to live in Core with a
  reviewed spec, so a second mode can be built on Core without reaching into
  the first.
- **The end-to-end result is trusted.** A failing run means a named scenario
  no longer holds. A passing run means the package's scenarios hold. A change
  to a package runs that package's end-to-end tests.

Documents that never drift are not an outcome. Code is the contract; a living
spec is the best current understanding of intent, and it drifts. Documents
point at the structure; the code carries it.

## Out of scope

- Moving all shared game code to Core, or any fixed share of it.
- Moving all browser journeys out of `tests/`, or any fixed share of them.
- Weekly harness repair from the close-loop reports, including commit duration.
- Judging whether a test is worth keeping. The test KonMari skills do that.
  Where a test lives and which scenario it verifies are in scope.
- Building an agent-run acceptance suite. [Question 6](#open-questions) asks
  whether to try one.
- Tools supplied by FAB.
- Changes to game behaviour, `CHALLENGE` or `firestore.rules`.

## Candidate work

None is a condition for closing.

- Correct the architecture document, the game root spec and the `AGENTS.md`
  context map to state the structure.
- Write the path into the documents and skills that agents read before a game
  change.
- Walk the path with a first component.
- Report misplaced code as a warning whose count falls, as the spec gate does
  for specs. Count runner-side imports of package source the same way.
- Select checks by package, so that a study change runs no tests and a Mode A
  or Core change runs Mode A's end-to-end tests.
- [Give Mode A its end-to-end tests](../../../plans/tasks/0004-mode-a-end-to-end-tests.md),
  the first walk of step 4.
- Move Studies into a separate package.
- Move the flight viewport out of the application shell.

Further walks of the path, proposed on 2026-12-08 from the
[Advance Fighter Mk.2 study](../../../apps/web/src/content/lab/studies/advance-fighter-mk2-2026-12-07.mdx).
The study is discovery; each task settles its decisions in specs before it
changes code.

- [Give the Fighter's chassis geometry one definition in Core](../../../plans/tasks/0005-fighter-chassis-definition.md).
- [Make stabilizer pairs chassis data](../../../plans/tasks/0006-stabilizer-pairs-as-chassis-data.md).
- [Move the A/H-K Mk.1 drawing to Core and colour it from the ramps](../../../plans/tasks/0007-ahk-drawing-in-core.md).
- [Give Core the Advance visor Mk.2 master and draw it in flight](../../../plans/tasks/0011-advance-visor-mk2-master.md).
- [Put the Advance Fighter Mk.2 hull drawing in Core](../../../plans/tasks/0009-mk2-hull-drawing-in-core.md).

[Field the Advance Fighter Mk.2 as a preview ship](../../../plans/tasks/0010-field-the-mk2-as-preview.md)
is a product change, not a walk of the path. It uses what these tasks leave in
Core.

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

The study decides whether the Mk.1 data keeps a separate name.

### The Mode A journeys

Logged 2026-12-08 from the review of the
[Advance visor Mk.1 work](../../../plans/tasks/0002-aegis-visor-master.md).
Moving the visor master into Core stopped the browser suite from collecting.
The observations are in [Where the repository stands](#where-the-repository-stands).

Direction from the designer: Core keeps its Vite import and does not change to
suit the tests. Mode A's end-to-end tests belong in `packages/mode-a`, and each
verifies a spec scenario. The four journeys that import Mode A source are
replaced, not patched in place. The competition journey keeps working, because
it gates releases.

## Open questions

1. Where does the path's rule live? `AGENTS.md` changes only on the designer's
   instruction.
2. Does the same path serve the other places in the table, such as study
   material in the shell, or is it specific to Mode A and Core?
3. If a check reports misplaced code, how does it decide that a component is
   shared before a spec says so?
4. Which verified spec shows the "says too little" problem? One example shows
   what the spec review in step 2 of the path should catch.
5. Is the epic open-ended, or does it set a nearer horizon first?
6. Does the repository want acceptance journeys that an agent walks and judges,
   beside the scripted end-to-end tests? Proposal: not as work in this epic.
   After Mode A has scenario-based end-to-end tests, run one trial in which an
   agent walks one spec's scenarios in the browser and reports what it saw
   apart from what it concludes. Such a run is a report, never a gate, and does
   not replace the designer's playtesting.
7. Which harness rules exist only because the end-to-end suite was unreliable?
   No one has traced them.
