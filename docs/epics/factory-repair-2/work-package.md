---
generated:
  by: anthropic/claude-fable-5-2
  at: "2026-11-29T03:17:51Z"
verified: []
---

# Epic: Factory Repair, Part Two

Active work package. It starts in the week of 2026-11-30 to 2026-12-04, which
has [three success criteria](#the-week-of-2026-11-30-to-2026-12-04), and
continues after it. Runs beside the
[Ship CAD epic](../shipCAD/work-package.md) under the
[working arrangement](../README.md).

**Collateral blocker resolved (2026-11-29):** The Design System content
collection cutover met the [collateral task's exit gate](design-system-content-collection-blocker.md#cutover-and-exit-evidence).
The four historical Design System URLs and the legacy redirects `/builder`,
`/lab/entities/ship` and `/credits` are retired under the [Web spec](../../specs/web/spec.md);
all canonical routes remain preserved. This does not complete the epic or
establish a green release gate.

## Verification state

Nothing in this document has been verified by a human. It separates three kinds
of statement:

- **Observed:** read from the repository at `91e532e4` (`feat/0-7-0`) on
  2026-11-29 by the generating agent. Counts are of tracked files and of lines in
  `.ts`, `.svelte`, `.astro`, `.css` and `.mdx` files. An observation is not a
  human check.
- **Hypothesis:** the designer's starting picture of the architecture, to be
  investigated.
- **Proposal:** this document's recommendation. A proposal becomes a decision
  only when the designer agrees it and it is written into a spec.

## Goal

Make the codebase cheaper for agents to navigate and maintain, and easier for
people to understand, by giving every application and package a stated
responsibility, root-spec coverage and an enforced dependency boundary. Void Drift keeps
shipping features during the repair: this is a brownfield factory repair, and
the Ship CAD epic is the feature stream that tests it.

Package boundaries are the means. Inside one application a wrong dependency is
a finding someone has to notice; across a package boundary it is an import that
does not resolve. The epic turns today's findings into hard errors.

A file moves only when the move has a concrete, stated benefit.

### Direction given by the designer (2026-11-29)

Stated in conversation and recorded here by the generating agent; like the rest
of this document it awaits a recorded human check.

- The four developer applications — Lab, Studies, Design system and Ship CAD —
  each live in their own package and are mounted by the application shell.
- Studies, the developer diaries, do not live in `apps/web` at all.
- Turning coupling findings into hard errors is a goal of the epic, not a side
  effect.

## What the repository shows today

### Workspace (observed)

| Unit | Depends on | Size | Holds |
| --- | --- | --- | --- |
| `apps/web` (`web`) | core, mode-a, Astro, Svelte, Sentry | 60,626 lines | Every route, layout and Svelte component: game shell, Hangar, Field Guide, Lab, Design system pages, Studies, reviews |
| `packages/core` (`@void-drift/core`) | zod | 8,547 lines | Physics, camera, input, renderer, effects, procedural assets; also design tokens, shared CSS, fonts and two factory schemas |
| `packages/mode-a` (`@void-drift/mode-a`) | core, firebase, zod | 28,612 lines | Simulation, all four game modes, ships, parts, part artwork, loadouts, enemy AI, Firebase client, leaderboard schema |

`apps/web` is the application shell, not owned by `mode-a`. The single-player
game in `mode-a` consumes the shared game core in `core`. Player-facing game
screens currently in `apps/web` are an ownership boundary to separate in this
epic; their ownership and remaining entry-point choice are in [decision 3](#unresolved-decisions).

Neither package imports Svelte or Astro. `packages/core` imports nothing from
`mode-a` or `apps/web`. Packages are consumed as TypeScript source; there is one
static Astro build and one deployment.

Inside `apps/web/src`:

| Area | Lines | Owner by spec |
| --- | --- | --- |
| `content/lab/studies` | 16,418 | Studies |
| `components/lab` | 14,630 | Lab, plus Design system demos (`Lab*.svelte`) |
| `components/studies` | 11,224 | Studies |
| `lib` | 5,639 | Mixed: Lab instruments (`instrument`, `flight-scene`, `gravity-tuning`), game (`flight-contacts`, `game-field`, `game-screen`), assets, stores |
| `pages/lab` | 4,899 | Lab, Design system, Studies and reviews share the `/lab/` prefix |
| `components/*.svelte`, `*.ts` (root) | 4,281 | Game shell (`FlightDeck`, `TitleScreen`, `ShipBuilder`) mixed with Design system parts (`PageHeader`, `Tray`, `Logo`, `Dialog`) |
| `components/inputs` | 1,382 | Design system |

About three quarters of the application's source is development tooling and
study material rather than the player-facing game.

### Root specs (observed)

| Unit | Root spec | Human check |
| --- | --- | --- |
| Game: single-player game (`packages/mode-a`) and shared game core (`packages/core`) | `docs/specs/game/spec.md` | 2026-11-25 |
| Lab | `docs/specs/lab/spec.md` | 2026-11-24 |
| Design system | `docs/specs/design-system/spec.md` | 2026-11-25 |
| ShipCAD | `docs/specs/shipCAD/spec.md` | 2026-11-27; amended 2026-11-29 (route ownership), amendment not yet checked |
| Studies | `docs/specs/studies/spec.md` | none recorded |
| Application shell (`apps/web`) | `docs/specs/web/spec.md` | none recorded |

### Hypotheses against evidence

| Hypothesis | What the repository shows | Standing |
| --- | --- | --- |
| An application shell, the Astro site, hosts and connects the applications | `apps/web` is the only application and holds all of them. The ShipCAD spec names an "Astro shell" that serves a route and mounts an editor from a package. `docs/ARCHITECTURE.md` governs the shell as workspace infrastructure. | Supported as a direction; the shell is not yet separated from what it hosts |
| Mode A is the single-player game in development | `packages/mode-a` holds the simulation and rules. Its Svelte screens live in `apps/web/src/components`. | Supported |
| Mode A has variants: Practice, Gauntlet, Survival and others | The verified game spec names four **modes**: Survival, Practice, Derelicts and Gauntlet. It says none is a variant or setting of another. Playground is a setting, not a mode. | Supported, with a naming collision: "Mode A" is a package, "mode" is a way to play |
| The Lab is game development tooling | Verified Lab spec. Tools live in `pages/lab`, `components/lab` and `lib`. | Supported |
| Design system, design studies and Ship CAD are sibling applications | Lab, Studies and Design system specs each declare the three as peers under shared `/lab/` navigation; the ShipCAD spec declares it a sibling of the Lab. | Supported by specs. In code, only route prefixes and folder names separate them |
| A shared game core holds physics, ship parts, engines and common rules | `core` holds physics, camera, input, rendering and effects. Ships, parts, engines, loadouts and build physics are all in `mode-a`. | Half supported: a future Mode B could not reuse ships or parts without depending on `mode-a` |
| The architecture should accommodate Mode B | The stale monorepo spec sketches `packages/mode-b`. Nothing else prepares for it. | Open |

### Misplaced code and coupling (observed)

1. **Design system code is split across three places.** Tokens, shared CSS and
   fonts are in `packages/core/src/lib/styles` (15 files); canvas mirrors in
   `packages/core/src/lib/ui`; Svelte inputs in `apps/web/src/components/inputs`;
   `PageHeader`, `Tray`, `Logo` and `Dialog` in the shell's component root. The
   ShipCAD spec forbids ShipCAD from importing `apps/web` and forbids
   adding Design system code to `core`, so it needs a shared UI boundary that
   does not exist.
2. **A package test depends on the application.**
   `packages/mode-a/src/lib/lab-instrument.test.ts` imports
   `apps/web/src/lib/instrument`.
3. **The game depends on a study's files.** `FlightDeck.svelte` and
   `GameFieldBackdrop.svelte` import
   `apps/web/src/lib/assets/rock-planets/authored-materials.ts`, which loads
   planet images from `public/studies/mercury-2026-11-12/`.
4. **A Lab test depends on a study fixture.**
   `apps/web/src/lib/flight-scene/flight.test.ts` imports
   `components/studies/rock-atmospheres/fixture`.
5. **Standalone pages import study components.** Sixteen pages in
   `pages/lab/reviews` and four other Lab pages import from `components/studies`.
6. **Flight-rendering components have no stated owner.** Lab components import
   `GameField`, `FlightLayers`, `Canvas`, `Controls` and `FlightContacts` from the
   shell's component root, beside the game-mode shells the Lab may not import.
7. **Factory schemas sit in the game core.** `release.mjs` and
   `verification-ports.mjs` are in `packages/core/src/lib/schemas`.
8. **Context documents have drifted.** `AGENTS.md` maps `pages/lab` as "The
   Lab" and misspells the architecture path; `docs/ARCHITECTURE.md` says core owns
   shared styles; the monorepo spec is historical.

`scripts/check-contracts.mjs` already enforces two boundaries: Lab and Studies
files do not import a game-mode shell, and every shared Design system part has a
page. Nothing checks package direction, study isolation or ShipCAD isolation.

## Scope

### In scope

1. **Boundary map.** Confirm or correct the tables above and agree the list of
   applications and packages with the designer.
2. **Root-spec coverage.** Every package is governed by a root spec. Reuse
   existing root specs and amend them where needed; one root spec can govern
   multiple packages, such as Design system runtime and documentation. A
   package is not necessarily a feature. Write or amend specs with the
   write-spec skill, identifying responsibilities and ownership. Workspace and
   harness setup is not a feature and needs no root spec. Update
   `docs/ARCHITECTURE.md` to describe package layout and dependency directions.
3. **Incremental reorganisation** around the agreed responsibilities, in the
   order under [Sequence for the epic](#sequence-for-the-epic).
4. **Boundary checks.** Extend `pnpm check:repo` so each agreed dependency
   direction fails the gate when broken.
5. **Context documents.** `AGENTS.md`, `docs/ARCHITECTURE.md` and the spec index
   agree with the result.
6. **Workspace wiring.** Establish consistent source aliases for workspace
   packages in the host and applicable verification configurations. Mounted
   developer apps share the host configuration.

### Out of scope

- Building Mode B, or moving code for it beyond what an agreed boundary needs.
- Any change to simulation behaviour, the `fires-in-the-sky` ruleset, `CHALLENGE`
  or `firestore.rules`.
- Changing public or `/lab/` route addresses.
- Separate builds, deployments or runtime module federation.
- Redesigning Lab tools, studies or Design system parts while moving them.
- Ship CAD features: these belong to the [Ship CAD epic](../shipCAD/work-package.md).
- Promoting study code into production.

## Target

The shape follows the designer's direction above. Package names, entry points
and the mechanism details are proposals.

**"Micro frontend" as source independence, not deployment independence.** Each
developer application is a workspace package. `apps/web` stays the one Astro
build and the one deployment: it owns the player-facing routes, shared
navigation, error reporting and the build, and it mounts the developer
applications without holding their source.

### How a package is mounted

Checked against the installed Astro 7.4.13 and `apps/web/src/content.config.ts`.
None of it has been built here yet.

- **Routes.** The package exports an Astro integration that calls `injectRoute`
  with `.astro` entry points inside the package. The shell lists the integration
  in `astro.config.mjs`. Route addresses do not change.
- **Content.** A `glob` loader's `base` is any directory. The package exports
  its collection definition, schema included; the shell's `content.config.ts`
  re-exports it. Registration is the only part Astro requires in the
  application.
- **Layouts and components** are imported from the package like any other
  module. MDX imports resolve relative to the MDX file.
- **Static media.** `public/` belongs to the application, and a package cannot
  add to it by itself. `apps/web/public/studies/` holds 843 tracked files, which
  studies reference 398 times by absolute `/studies/...` URL. Proposal: the
  Studies integration serves its media directory in development and copies it at
  build, so URLs and references stay as they are and closed studies still work
  without JavaScript.

The shell's knowledge of a developer application is then one integration entry,
plus one collection re-export where the application has content.

### Units

| Unit | Holds | May import |
| --- | --- | --- |
| `apps/web` | Shell: player-facing routes, shared navigation and build; game screens currently remain here pending their move | Everything below |
| `packages/studies` | Study MDX, study components, `StudyLayout`, the Studies routes, study media | lab, design-system, mode-a, core |
| `packages/lab` | Lab tools, benches and instruments, `LabLayout`, the Lab routes | design-system, mode-a, core |
| `packages/design-system` | Tokens, shared CSS, fonts, canvas mirrors, Svelte primitives; the `/lab/ds` pages and their demos | The library part imports nothing from the game |
| `packages/ship-cad` | Per its spec. Owned by the Ship CAD epic | design-system, mode-a |
| `packages/mode-a` | The single-player game | core |
| `packages/core` | Game core, without styles, fonts or factory schemas | — |

No package imports `apps/web`, and no game package imports a developer
application.

### What the boundaries force

Each of these is an observed coupling that stops resolving once the package
exists, so it must be settled before or with the move:

- **Game art in a study folder** (finding 3). The planet textures `FlightDeck`
  loads are production assets and move to a game-owned location before Studies
  leaves.
- **Flight-rendering components in the shell** (finding 6). The Lab imports
  `GameField`, `FlightLayers`, `Canvas`, `Controls` and `FlightContacts` from
  `apps/web`. A Lab package cannot. They need a home that both the shell and
  the Lab may import, which brings decision 3 forward.
- **Lab instruments used by studies.** The Studies spec allows studies to embed
  them, so the Lab package needs a public entry point for them.
- **The Lab test that imports a study fixture** (finding 4) and the `mode-a`
  test that imports the application (finding 2) point the wrong way and are
  repaired, not accommodated.
- **Review pages** (finding 5) import study components from `pages/lab/reviews`.
  They move with Studies or stop importing them.
- **Design system pages that show game artwork** (`/lab/ds/engines`,
  `/lab/ds/weapons`, `/lab/ds/parts`) depend on the game, while the primitives
  the game uses must not. One package then needs two entry points, or the pages
  and the library are two packages.

## The week of 2026-11-30 to 2026-12-04

The epic is longer than the week. The designer set the week's success criteria
on 2026-11-29:

1. **Root-spec coverage exists.** Every package is governed by a root spec,
   reusing and amending existing specs where needed; one spec may cover multiple
   packages. Each governing spec has `generated` and `verified` provenance, and
   `docs/ARCHITECTURE.md` describes the package layout and dependency
   directions. A spec with no human entry in `verified` exists but is reported
   as unverified.
2. **A package has moved.** At least one unit that lives in `apps/web` or
   `packages/core` today is a workspace package, complete: none of its source
   remains in its old place, its consumers import it through its public entry
   point, and a wrong-way import fails. The Design system is the proposed
   candidate, because every developer application imports it.
3. **A Ship CAD proof of concept has shipped using this model.** It is a package
   mounted by the shell through its own integration, with no ShipCAD source in
   `apps/web`. Its content is the [Ship CAD epic's](../shipCAD/work-package.md)
   to define.

"Shipped" means present in the built site on the integration branch, not
released to production (designer, 2026-11-29).

The week holds two conditions while meeting these: the checks pass for what
landed (`pnpm verify:changed` before each commit, full `pnpm verify` at the end
of the week), and nothing changes in the `fires-in-the-sky` ruleset or in
canonical route addresses, with the retired URLs noted [above](#epic-factory-repair-part-two). No package is left half moved on the integration
branch.

Order for the week: update `docs/ARCHITECTURE.md` and settle the decisions the
first move needs; establish or amend the governing root spec before each move;
land the Ship CAD slot, which proves the mount mechanism on the smallest
application; move the first package; complete root-spec coverage for the
remaining packages.

## Sequence for the epic

After the week, in this order. No dates are set.

1. **Design system**, if the week did not finish it.
2. **Untangle the game from its tools.** Findings 2, 3, 4 and 6: game art out of
   the study folder, flight-rendering components to their agreed home, the two
   wrong-way tests.
3. **Studies.** Content, components, layout, routes and media, including the
   review pages if decision 6 says so.
4. **Lab.** The largest move: 14,630 lines of components plus most of
   `apps/web/src/lib`.
5. **Close.** Context documents and final measures.

Root-spec coverage precedes the code it governs, using an existing spec or an
amendment where appropriate. Each step lands in the integration
checkout as it is finished, in commits small enough to land the same day.

## Acceptance criteria for the epic

These describe the finished epic, not the week.

### Clearer ownership

- Every package is governed by a root spec; a root spec may govern multiple
  packages. Each directory directly under `apps/web/src/components`,
  `apps/web/src/lib` and each package's `src` has exactly one owner named in a
  root spec.
- The repository map in `AGENTS.md` matches `docs/ARCHITECTURE.md`.

### Useful boundaries

- Workspace packages resolve as source through consistent Vite aliases in the
  host and applicable verification configurations; mounted developer apps share
  the host configuration.
- Lab, Studies, Design system and Ship CAD are each a workspace package, mounted
  by the shell through an integration.
- `apps/web` holds no source file of a developer application: nothing under
  `components/lab`, `components/studies`, `components/inputs`,
  `content/lab`, `pages/lab` or `public/studies`, and no Lab instrument under
  `lib`.
- Each package's manifest declares only the dependencies `docs/ARCHITECTURE.md`
  allows it, so a wrong-way import fails to resolve in type checking and the
  build. Each boundary is shown to fail on a deliberately introduced violation.
- `pnpm check:repo` covers what manifests cannot: relative imports that climb
  out of a package, and absolute URLs into another unit's media.
- No package imports from `apps/web` (one import today).
- `packages/core` holds no stylesheet, font or token file (15 today).
- Game and Lab code uses no study component, fixture or media (findings 3 and
  4 today).
- No game route or package imports a developer application.

### Preserved behaviour

- Each reorganisation commit passes `pnpm verify:changed` before it is made, and
  full `pnpm verify` passes when a package move completes.
- `CHALLENGE`, `firestore.rules`, `tuning.json` and the replay tests are
  unchanged. No existing test is weakened or deleted to make a move pass.
- All canonical routes remain preserved; `/lab/ship-cad` is added. The four
  retired Design System URLs and the legacy redirects `/builder`,
  `/lab/entities/ship` and `/credits` are not published, per the
  [Web spec](../../specs/web/spec.md).
- The built JavaScript for `/` contains no ShipCAD, Lab or Studies code that it
  did not contain at the start.

### Lower navigation and maintenance cost

- Baseline and final values are recorded for: lines per owner; imports that
  cross an owner boundary against the agreed direction; files in `apps/web/src`
  with no named owner.
- Cross-owner violations reach zero for every boundary in `docs/ARCHITECTURE.md`.
- A fixed set of five "where do I change X" questions is answered by a fresh
  agent before and after, starting from `AGENTS.md`. The number of files read to
  reach the right file does not rise for any question and falls for most.
  The questions are written before the first move.
- Each move's commit body states its benefit. A proposed move without one is
  dropped and noted here.

## Dependencies

- The designer's decisions below. The Design system move waits on decision 1,
  the untangling on decision 3, Studies on decisions 4 and 6.
- The Ship CAD epic depends on the Design system package for its editor and on
  the package slot for its proof of concept.
- The shared preview, `pnpm verify:changed` and the commit hooks, as described
  in `docs/development.md`.

## Unresolved decisions

1. **Design system: one package or two?** The primitives are used by the game;
   the `/lab/ds` pages show game artwork. Proposal: one `design-system` package
   with a library entry point that imports nothing from the game and a separate
   entry point for the pages, as `ship-cad` separates `lib` from `editor`.
2. **Design system spec location (resolved).** The spec lives at
   `docs/specs/design-system/`, alongside its sibling tools.
3. **Home of the game's Svelte components.** Settled in the [Web](../../specs/web/spec.md)
   and [game](../../specs/game/spec.md) specs: each game package (`@void-drift/mode-a`
   and future game packages) owns its mode-specific Svelte screens. The shared
   game boundary, not `apps/web`, owns the flight viewport: `GameField`,
   `FlightLayers`, `FlightSky`, `Canvas`, `Controls`, `FlightContacts` and
   `TurbulentBloomFilter`.

   The remaining implementation choice when moving the viewport is which public
   game package entry point exports it: `@void-drift/mode-a` initially, or
   `@void-drift/core` once Mode-A-specific sky and layer couplings are inverted.
4. **Study media.** Serve and copy from the package, keeping `/studies/...`
   URLs, or import media from MDX and rewrite 398 references. Proposal: serve
   and copy.
5. **Naming.** "Mode A" names a package and "mode" names Survival, Practice,
   Derelicts and Gauntlet. Proposal: keep the game spec's "mode" for ways to
   play, and call `mode-a` the single-player game in specs.
6. **Are review pages (`pages/lab/reviews`) part of Studies?** They import study
   components but sit outside the collection. Proposal: yes, they move with it.
7. **Shared navigation.** `apps/web/src/data/lab-pages.ts` lists every
   developer page in the shell. Whether each package contributes its own entries
   or the shell keeps the list is open.
8. **Home of ships and parts for a future Mode B.** Proposal: record intent,
   move nothing.
9. **Destination of the factory schemas in `core`.**
10. **The agent navigation probe.** Whether to run it, and who writes the five
    questions.

## Coordination

This epic owns the shared boundaries. The rules, the list of shared files and
the synchronisation points are in the [working arrangement](../README.md).
