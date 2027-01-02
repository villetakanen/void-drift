# 01 — Codebase Audit (`feat/0-8-0` @ `eb53ddc`)

Facts observed at commit `eb53ddc`, audited against the settled Mode B requirements (sibling `@void-drift/mode-b` standalone app, shared Svelte viewport components in `@void-drift/core`, dynamic `1×–8×` split screen, Super Melee fleet carryover, keyboard + controller config, no touch / no Mode A `FlightDeck`).

## Subsystem readiness

| Subsystem | Current owner | Readiness | What already works | What needs work for Mode B |
| --- | --- | --- | --- | --- |
| Motion, gravity, atmosphere, collisions | [`packages/core/src/lib/physics/`](../../packages/core/src/lib/physics/) | **Ready** | `CollisionWorld`, `sweepContact`, `angular-motion.ts`, `propulsion.ts`, `updateShip`, `antipodalWrap`, `CURRENT_ARENA_RADIUS = 1600`. | Nothing — `b3246eb` already extracted shared motion physics to Core. |
| World generation & celestial bodies | [`packages/core/src/world/`](../../packages/core/src/world/) & [`packages/core/src/lib/assets/`](../../packages/core/src/lib/assets/) | **Ready** | Seeded yellow + white-dwarf systems, `Renderer`, `drawWorldHud`, `drawSunFields`, planet asset loaders. | Hoist planet appearance cache (`planetAppearances`, `HabitableMaterials`) into shared runtime so Mode A, Mode B, and Lab share it. |
| Camera | [`packages/core/src/lib/physics/Camera.ts`](../../packages/core/src/lib/physics/Camera.ts) | **Mostly ready** | Instanced `Camera` with `1×–8×` `speedWidestZoom`, `frameSpeed`, `frameTarget`, `activeWidth`/`activeHeight`, `cssScale`. | Add two-ship shared framing mode (frames P1 + P2 midpoint/span clamped to `1×–8×`) alongside per-pilot split framing; add dynamic split/merge hysteresis controller. |
| Ship geometry & contact hulls | [`packages/core/src/ships/`](../../packages/core/src/ships/) | **Ready** | `CONTACT_HULLS`, chassis geometry, stabilizers in world units. | Nothing. |
| Sound voices | [`packages/core/src/lib/sound/`](../../packages/core/src/lib/sound/) | **Ready** | [`createHullVoice(ctx, dest)`](../../packages/core/src/lib/sound/hull.ts#L8-L14) and `createIonVoices(ctx, dest)` accept any `AudioNode` destination. | Build dual-channel stereo-panned session (`-0.75` / `+0.75` + limiter) in Mode B / Core; [`flight-sound.ts`](../../apps/web/src/lib/flight-sound.ts) stays 1P. |
| Shared Svelte viewport components | [`apps/web/src/components/`](../../apps/web/src/components/) | **Trapped in `apps/web`** | `FlightLayers.svelte`, `FlightSky.svelte`, `GameField.svelte`, `FlightContacts.svelte`, `TurbulentBloomFilter.svelte`, `fx-glow.ts`, `sky-tile.ts`. | Move these shared viewport components into `@void-drift/core` (matching [`docs/specs/game/spec.md`](../specs/game/spec.md#architecture)); decouple `GameField` sky worker bake so a host can pass a single pre-baked `skyUrl` to merged and split panes. |
| Astro app integration pattern | [`packages/ship-cad/`](../../packages/ship-cad/) & [`astro.config.mjs`](../../apps/web/astro.config.mjs#L9-L113) | **Ready pattern** | `@void-drift/ship-cad/astro` demonstrates how a sibling workspace package mounts its own Astro routes inside `apps/web`. | Mirror this pattern with `@void-drift/mode-b/astro` (e.g. mounting `/melee` or `/mode-b` with its own bespoke title screen). |
| Input & controllers | [`packages/core/src/lib/entities/Input.ts`](../../packages/core/src/lib/entities/Input.ts) | **Coupled to 1P keyboard** | Clean 5-action resolution (`L`, `R`, `LR`, `LF`, `RF`), blur/visibility reset. | Hardcoded single `KEY_DIRECTIONS` merging WASD + Arrows; no rebindable key maps; no Gamepad API adapter. |
| Fleet catalog, mounted flight & build rendering | [`packages/mode-a/src/lib/`](../../packages/mode-a/src/lib/) | **Trapped in `mode-a`** | `schemas/loadout.ts`, `build-flight.ts`, `build-renderer.ts`, `stepMountedActor` ([`gauntlet.ts`](../../packages/mode-a/src/lib/gauntlet.ts#L109)), `config.ts`. | Extract into `@void-drift/core`; extend `build-renderer.ts` beyond `"charcoal"` Scout so all 7 chassis support a distinct P2 livery. |
| Weapons, drones, fission, targeting | [`packages/mode-a/src/lib/`](../../packages/mode-a/src/lib/) | **Coupled to 1P allegiance** | `acquireFleetTargets`, `DroneFlight`, `FissionFlight`, `shipContactImpact`, `SalvageSystem`. | Binary allegiance against `PLAYER_BODY_ID`; `SalvageSystem` conflates world derelicts with per-ship weapon state. |
| Simulation | [`packages/mode-a/src/lib/simulation.ts`](../../packages/mode-a/src/lib/simulation.ts) | **Coupled to 1P** | 60 Hz / 4-substep deterministic loop; `CollisionWorld` handles arbitrary `ContactShip[]`. | Mode B builds its own clean symmetric `SuperMeleeSimulation` consuming extracted Core flight/combat primitives (no edits to Mode A's 2,088-line `Simulation` rules). |
| Frame rendering & FX | [`flight-frame.ts`](../../packages/mode-a/src/lib/flight-frame.ts), [`gravity-fold-fx.ts`](../../packages/mode-a/src/lib/gravity-fold-fx.ts), [`fx-surface.ts`](../../packages/core/src/lib/effects/fx-surface.ts) | **Coupled to 1 camera & `Simulation`** | `FLIGHT_LAYERS`, `FLIGHT_PASSES`, `FxPass` culling, `FxSurface` `camera.multiply(prev.inverse())` reprojection, `presentFlightFx` 1/8-res glow. | Generalize `FlightFrame` to a read-only `FlightRenderScene`; extract `FissionExhaust` capture out of `FlightFx`; add `FxSurface.seedFrom(other)` for seamless merged ↔ split handoff. |

## Concrete single-player couplings to break

### 1. Binary allegiance via `PLAYER_BODY_ID`

In [`targeting.ts`](../../packages/mode-a/src/lib/targeting.ts#L37-L45) and [`targeting.ts`](../../packages/mode-a/src/lib/targeting.ts#L278-L282):
- `isDroneEnemyHull(carrierId, body)` evaluates `(carrierId === PLAYER_BODY_ID) !== (body.id === PLAYER_BODY_ID)`.
- Point-defence filtering repeats the same binary check, and [`drone-flight.ts`](../../packages/mode-a/src/lib/drone-flight.ts#L23) and [`fission-contact.ts`](../../packages/mode-a/src/lib/fission-contact.ts#L8) import it directly.

**Fix:** Replace with explicit `teamId` / `areHostile(a, b)` on `SalvageBody` and `AcquisitionShooter` (Mode A passes `teamId = 0` for player, `teamId = 1` for hostiles, preserving 100% identical behavior).

### 2. `SalvageSystem` conflates world derelicts with per-ship weapons

[`salvage.ts`](../../packages/mode-a/src/lib/salvage.ts) bundles derelict spawning/scoring with per-ship weapon cooldowns, turret angles, plasma streams, and weapon events. Splitting `ShipCombatSystem` (per ship) from `DerelictEncounter` (optional world hazard layer) gives Mode B clean symmetric weapon ownership whether Derelicts are Off or On.

### 3. Shared Svelte viewport components live in `apps/web`

`FlightLayers.svelte`, `FlightSky.svelte`, `GameField.svelte`, `FlightContacts.svelte`, and `TurbulentBloomFilter.svelte` currently live in `apps/web/src/components/` and import `@void-drift/mode-a`. Moving them (and their pure helpers) into `@void-drift/core` fulfills the existing boundary in [`docs/specs/game/spec.md`](../specs/game/spec.md#architecture) and lets Mode A, Mode B, and Lab compose them directly.

### 4. `FlightFrame` expects Mode A `Simulation` and one `FlightFx`

- [`flight-frame.ts`](../../packages/mode-a/src/lib/flight-frame.ts#L108-L125) reads `sim.ship`, `sim.opponents`, and `sim.salvage` directly. Replacing that with a read-only `FlightRenderScene` interface lets both Mode A and Mode B share every pass in `FLIGHT_PASSES`.
- [`FlightFx.captureFission(sim)`](../../packages/mode-a/src/lib/gravity-fold-fx.ts#L114-L120) binds fission capture to one `FlightFx` instance. Hosting `FissionExhaust` once per simulation (read-only during viewport draws) allows 1 merged viewport or 2 split viewports to read the same fission bursts without duplication or dropped ticks.

### 5. `FxSurface` continuity across dynamic merge ↔ split

[`FxSurface`](../../packages/core/src/lib/effects/fx-surface.ts#L91-L106) already reprojects its offscreen `history` canvas between any two camera transforms via `camera.multiply(this.camera.inverse())`. Exposing a `reprojectFrom(source: FxSurface, targetCamera: DOMMatrix)` helper lets the two split surfaces inherit live trails/sparks from the merged surface on split (and lets the merged surface composite/inherit on merge) with zero black-frame pop.

### 6. `GameField.svelte` duplicates sky worker preparation

[`GameField.svelte`](../../apps/web/src/components/GameField.svelte#L44-L69) triggers the 1536×1536 sky Web Worker per mounted instance. Hoisting sky preparation to a shared `prepareFlightSky(seed)` helper lets Mode B bake the sky once per bout and pass the same `url` to merged and split `FlightLayers`.
