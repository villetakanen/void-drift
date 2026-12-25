---
verified:
  - by: human:ville-takanen
    at: "2026-12-11T09:02:43Z"
---

# Architecture

Read for changes to structure, simulation, or data flow. Product intent belongs in
[vision](vision.md); verification belongs in [development](development.md).

## Current implementation

- Strict TypeScript, Astro routes, Svelte 5 and Vite.
- Mode A owns the fixed 60 Hz `Simulation`, seeded trials, ship profiles and Firebase boundary.
- `FlightDeck.svelte` composes the same systems for every game mode; the Lab never mounts it.
- The FX correction accumulates new stamps on a shared persistent Canvas surface
  above ships/world and below the deck. Overlap adds light; the whole image decays with
  game time. Core owns buffers, stamp caches, bounded moving sparks and scene budgets;
  mode supplies actual engine and collector activity. Engines retain only current
  outlets, not trail history. `/lab/fx` exercises six production simulations together.
  The [FX spec](specs/game/render/effects/spec.md) owns lifecycle and performance acceptance.
- The in-flight picture follows the [render model](specs/game/render/spec.md). It is a
  browser-composited stack. A prepared Milky Way image sits beneath World. Practice decodes the fixed Sol tile.
  Survival, Derelicts and Gauntlet prepare one image from the run seed during arrival.
  The canvases hold World for everything solid and the
  World HUD, FX for accumulated light, and LFX for live light. The browser
  composites the [derived glow](specs/game/render/fx.md#low-res-css-glow) between
  FX and LFX. The SVG flight contacts sit above LFX and the Deck above the
  contacts. `packages/mode-a/src/lib/flight-frame.ts` lists the painted layers
  and the ordered passes that draw on them. The method treats the browser as the machine a
  demo is written for: game code draws shapes, images and cached stamps, and the
  browser's own blending, scaling and filters do the rest. No game code loops over
  pixels per frame.
- Replay takes validated settings and ordered input/tick chunks. Rendering reads state;
  simulation time drives orbits and animation.
- `packages/mode-a/src/schemas/highscore.ts` defines the strict score schema.

## Workspace structure

The [Web spec](specs/web/spec.md) governs `apps/web`, the application shell, not part of `mode-a`. It owns site
composition, Vite configuration and the single static Astro build and deployment,
and mounts the game and developer applications. Package manifests own dependency
versions; pnpm manages dependencies. Vite aliases wire workspace packages into the
application as source, without intermediate package builds.

Package responsibilities and dependency directions govern the workspace. One
root spec may govern several packages; package layout does not determine feature
boundaries. These directions apply to package manifests and source imports:

- Game packages, including `packages/mode-a` (`@void-drift/mode-a`) and future
  game packages, own their simulation, rules and game screens. Mode A is the
  single-player game and consumes `packages/core` (`@void-drift/core`).
  The shared game core owns physics, camera, input and rendering foundations and
  is independent of `mode-a` and `apps/web`. The [game spec](specs/game/spec.md)
  governs both packages and owns the shared flight viewport, which game packages
  and the Lab compose without importing `apps/web`.
- The Design system owns shared UI, styles, fonts and a framework-free Canvas
  API.
- Design system documentation consumes the runtime and public exports of the
  owners it documents. The shell may supply examples without documentation
  importing the shell. Game and runtime code do not depend on documentation;
  documentation and examples are unreachable from the player entry.

## Agreed boundaries

The game's rules decide what appears on screen, such as which body the camera
keeps in view and which contacts get a cue. The application shell passes those
decisions to the camera, the renderer and the HUD, which draw what they receive.

- Use existing packages rather than a new engine framework.
- Game artwork is procedural. No external image or audio assets unless there is
  no other way. Decision of 2026-11-16: authored raster art is acceptable for
  planet surfaces. Art direction belongs in [Design](DESIGN.md); ship construction
  follows the [ship drawing guide](ship-drawing.md).
- The current renderer uses `CanvasRenderingContext2D`. Reuse vectors/buffers in
  hot loops; prefer scalar arithmetic and `Math.hypot` where appropriate.
  Decision of 2026-11-03: the [FX layer](specs/game/render/effects/spec.md) may use a different
  backend when its behavior, performance and experience justify it. Its dependency
  boundaries and simulation authority remain unchanged. Backend alternatives are
  documented as proposals in the [archived FX investigation](https://github.com/villetakanen/void-drift/blob/9a7fd79e90a7d30aa407ac149162d6b1d50c5d14/docs/plans/2026-11-03-fx-framework-triage.md).
- The target simulation accepts explicit time, randomness, configuration, and input
  so scenarios can be replayed. Rendering consumes simulation state.
- Lab and game consume the same simulation, camera, configuration, and drawing code.
- Zod schemas define changed data shapes and validation rules before their consumers are implemented.
  Parse network data at the boundary; keep internal computation strictly typed.
- Use Svelte 5 Runes for new reactive component state. Existing store integration
  is migration context. Use Astro routes for pages and local state for game screens.
- Controls update the simulation immediately. If networked moving entities are
  introduced, interpolate snapshots and reconcile meaningful disagreement; send
  essential state. Arena wraps and resets have explicit transition rules.

## Canonical feature names

The flight screen has three kinds of overlay.

- **World HUD:** markings drawn on the World layer and anchored to things in the
  world, such as the sun's field rings and a planet's orbit, gravity boundary and
  name. They move with the world; their strokes, dashes and text keep their size
  on screen as the world zooms. Decision of 2026-11-16: every planet has the same
  World HUD.
- **Flight contacts** use one stage-fixed SVG for bearing, type and separation on the
  invisible [arrow circle](specs/game/render/flight-contacts/spec.md).
- **Deck:** the screen-fixed frame around the active area, outside the camera
  transform, drawn as page elements in the gutters. It holds:
  - **Instruments:** hull and power in the left gutter; time and score in the
    right.
  - **Thrust pads:** at the bottom of each side gutter.
  - **Info rows:** the top and bottom gutters, holding information such as the
    mode label, key hints, status lines, the version and the logo.

### Ship terms

Decision of 2026-11-29: each of these words has one meaning.

| Term | Meaning |
| --- | --- |
| Hull | The ship's structural health that the pilot manages in flight, as in the Deck's hull and power instruments. Nothing else. |
| Chassis | A ship's fixed frame: its shape, mass, slots and mount layout. `ChassisSchema` in `mode-a/lib/schemas/loadout.ts` validates it. |
| Model | In [ShipCAD](specs/shipCAD/spec.md), the whole thing being authored: the document holding nodes, surfaces and objects. |
| Body | In ShipCAD, the main kind of object in a model, as in the [ship drawing guide](ship-drawing.md)'s body, wings and canopy. A placed production cockpit is a cockpit object, not a body. |

## Backend and trust

Firebase Auth (anonymous) and Firestore replace the legacy Supabase runtime.
The new `void-drift-alpha` project uses Spark, with no billing upgrade. Old SQL and
migration documents remain historical; scores are not migrated.

- Documents live at `artifacts/void-drift/scores/{CHALLENGE}_{uid}_{shipId}`; `CHALLENGE`
  (`packages/mode-a/src/schemas/highscore.ts`) is `fires-in-the-sky` in the 0.7 release.
- `CHALLENGE` names the client's ruleset: the simulation, its parameters, and the
  sanctioned ships and parts. A ruleset has one board and never changes once it has one.
  Clients that carry the same ruleset share its board; controls are the client's own.
- A user retains one personal best per ship on a board (seed 2026). A client reads and
  writes its own ruleset's board only. Boards do not close: `firestore.rules` keeps a
  rule for each ruleset a released client carries.
- A release decides once whether it carries a new ruleset; see
  `docs/development.md#release`.
- Zod checks network data; tested Firestore rules enforce ownership, exact fields,
  bounds, ruleset name and increasing scores. Queries are bounded to 30 rows.
- Scores are **client-reported casual competition**, not cheat-resistant records.
  An attacker can fabricate a plausible score; no server simulation or rate limiting exists.
- Lab tuning is unranked. Only stock game configuration offers submission.
- No credentials are needed for local flight/Lab; unavailable scores are explicit.
- Firestore rules tests run against the emulator as a verification gate. The root
  Playwright suites, including competition, are hand-run legacy: never extend them
  or use them as gates. See [development](development.md#required-gates) for
  verification and release checks.

## Change discipline

Record significant architecture decisions with context and consequences. Keep current
implementation and planned targets distinct. Read relevant feature specs on demand;
historical roadmaps do not define current architecture requirements.

## Design tokens and component-private values

Decision of 2026-10-28: public design-system tokens express shared visual
rules (palette, spacing, typography, control accessibility, motion and states).
Components may also own private custom properties named `--_name`. These are not
part of the public design-token API and need not be promoted merely because they
are CSS variables.

Declare private properties on the owning component/container selector, not `:root`.
Use them for component composition, local aliases, and values derived from system
tokens, for example `--_group-spacing: var(--spacing-sm)` used for both padding and
gap. A button's radius alias or pseudo-element inset may be private while its shared
shape or border foundation remains public. Component-only constants can be private
when they encode implementation rather than a cross-application design decision.
Do not hide shared color, spacing, typography, focus or accessibility choices behind
private literals to avoid defining their system rules.

CSS does not enforce privacy: custom properties still inherit and can be overridden.
The underscore is an ownership convention. Consumers must not depend on or override
private properties; expose a public token or explicit variant when customization is
intended. Audit existing consumers before renaming a public property.

Study audits distinguish existing public tokens, proposed private composition,
missing shared foundations, and structural CSS/fixtures. Record derivations and
ownership, rather than demanding a public token for every value. Existing global
`--button-*` names remain compatibility aliases. Shared buttons now own private
composition properties; shared button groups own `--_group-spacing` and
`--_stack-max`. The canonical `/lab/ds/game-interface/actions` and application consume these same
definitions from `packages/design-system/src/styles/buttons.css`.

## Ship builder alpha — 0.4.0

`mode-a/lib/schemas/loadout.ts` validates chassis, parts and fixed-slot loadouts.
`build-flight.ts` owns assembled propulsion and energy calculations; Simulation
branches on an optional validated loadout while preserving legacy stock trials.
`build-renderer.ts` draws the same procedural fittings in the builder and flight.
`/hangar` composes the ShipBuilder and FlightDeck components.
Resource power is absolute nonnegative energy; runtime clamps it to build capacity.
Custom runs are unranked and cannot use the stock score submission path.
See [Hangar](specs/game/hangar/spec.md) for assembly and flight handoff; the
[ship-builder history](history/ship-builder.md) retains provisional physics and tuning decisions.


### Assembled propulsion

`ChassisSchema.baseSpeed` and `PartSchema.speedContribution` in `loadout.ts` own
chassis bases and per-engine values. `buildStats` derives the powered cruise ceiling
from physical installed mains; `applyBuildEngines` passes that value to every
assembled engine family. `engineImpulse` retains its linear taper, radial/transverse
decomposition and overspeed behavior. Validated assembled `FlightSettings.ion`
contains force and turn-rate tuning only. Pulse/charge timing, power, torque,
inertia, angular caps and stabilizer behavior retain their existing owners. Ranked
legacy stock physics remains separate.


### Default fleet — 0.4.3

Main-game `gameSettings` now supplies the fixed assembled Light-ion fleet, replacing
the legacy stock simulation at the game entry. New scores use `ion-1` IDs and queries;
Firestore retains the older challenge namespaces. `stockSettings` stays available
for legacy trials; `labSettings` retains the two-side-engine tuning fixture.

### LHI Fiddler flight integration — 2026-11-03

`fiddler-form.ts` preserves the supplied sketch's planar construction;
`fiddler.ts` owns the accepted scaled body, Wasp-sized window, mount coordinates,
and four stabilizers. Study and production drawing share these definitions. The
right-wing crossed-edge gap is repaired in that common geometry.

Fiddler uses two required matching engine pairs, five independent below-body
fittings, and the shared LHI four-stabilizer control path. Linking on commands the
two mains on the turning/braking side for forward thrust only; it leaves angular
authority with the stabilizers. Linking off separates main drive from single-input
turning. Fiddler profiles without a loadout acquire a valid default at the flight
schema boundary, so they cannot fall through to legacy stock physics or art.

It enters the main menu as 05 and the Hangar as an unranked flight trial. Score
validation retains the existing ranked fleet. Existing v3 Hangar stores gain a
Fiddler starting build without replacing their other ships. See the
[Hangar spec](specs/game/hangar/spec.md#fiddler-flight-trial--2026-11-03) for the
accepted starting fit and remaining human flight review.

## Shared development preview

The shared checkout serves saved work from all active tasks through one Astro development process on port 4321. A per-checkout macOS launchd job owns that process. The controller serializes lifecycle requests with a file lock, checks listener ownership and probes the Lab route. Vite resolves the workspace sources directly and hot reloads edits. Browser verification owns separate processes, ports and caches. See the [development workflow](development.md#shared-preview).
