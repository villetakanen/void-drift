# 05 — Implementation Roadmap, Verification, and Risks

Phased delivery plan aligned with Void Drift's ASDLC workflow: confirm granular spec details → draft and verify living specs (`spec-writer` + `spec-reviewer`) → author Zod schemas → extract Core runtime & shared Svelte viewport components → build `@void-drift/mode-b` → profile dynamic split-screen performance and verify.

## Phases

| Phase | Goal | Primary scope | Depends on | Exit gate |
| --- | --- | --- | --- | --- |
| **0. Living Specs** | Draft `docs/specs/mode-b/spec.md` from the [settled decisions](04-open-questions.md) (`/melee`, 7 canonical builds + 2 starter teams, continuous-arena carryover, dynamic `1×–8×` split screen with `82%`/`0.25 s` hysteresis and instant 4 px seam, bespoke HUD, keyboard/gamepad config, stereo audio) and narrow Core shared-component boundary updates via `spec-writer` + `spec-reviewer`. | `docs/specs/mode-b/`, `docs/specs/game/spec.md` (via `spec-writer`) | Settled D1–D11 | `pnpm check:specs`; human verification on governing specs. |
| **1. Core Extraction (Runtime + Shared Svelte Components)** | Move fleet schemas, mounted flight, combat runtime (`teamId` allegiance replacing binary `PLAYER_BODY_ID`), `ShipCombatSystem` (split from world derelicts), `FlightFrame` (`FlightRenderScene`), P2 hull liveries across all 7 chassis, `FxSurface.reprojectFrom()`, shared `FissionExhaust` capture, and shared Svelte viewport components (`FlightLayers`, `FlightSky`, `GameField`, `FlightContacts`, `TurbulentBloomFilter`, hoisted sky/planet asset helpers) into `@void-drift/core`. | `packages/core/`, `packages/mode-a/` (re-exports & adapter), `apps/web/` (import shared components from `@void-drift/core`) | Phase 0 | `pnpm test`, `pnpm test:browser:vitest`, `pnpm check:types`, `pnpm lint` green; ranked Survival baseline unchanged (`ranked-collision-baseline.test.ts`, `simulation.test.ts`). |
| **2. `@void-drift/mode-b` App Scaffold, Schemas & Super Melee Simulation** | Scaffold `packages/mode-b` + `@void-drift/mode-b/astro` mounting `/melee` in `apps/web/astro.config.mjs`; author Zod schemas (`MeleeShipDef`, `MeleeFleet`, `MeleeMatchConfig`, `MeleeTickInput`, `MeleeReplay`, `ControlBinding`); author the 7 canonical prebuilt builds & 2 starter teams; implement `SuperMeleeMatch` (continuous-arena carryover & elimination) and symmetric 60 Hz `MeleeSimulation`. | `packages/mode-b/`, `apps/web/astro.config.mjs` | Phase 1 | Unit test suite verifying deterministic 2P bout replay, simultaneous mutual destruction, continuous-arena position/hull/power carryover, team-based drone/point-defence/fission PvP, and point-budget validation. |
| **3. Dynamic Split-Screen Camera & Render/FX Pipeline** | Implement two-ship `1×–8×` shared camera framing, `DynamicViewportController` (shared ↔ split hysteresis + antipodal wrap handling), `SplitScreenStage.svelte` toggling seamlessly between 1 shared pane and 2 L/R panes with `FxSurface.reprojectFrom()` trail continuity, hoisted single sky bake, shared `bodyAppearances`, rival `FlightContacts`, and countdown P1/P2 callouts. | `packages/core/`, `packages/mode-b/` | Phase 2 | Vitest unit + browser tests (`pnpm test:browser:vitest`) covering shared-to-split transition at `1×`, hysteresis merge back at `82%` / `0.25 s`, single sky worker invocation, and non-overlapping bespoke HUD at `1024×640` and `1920×1080`. |
| **4. Keyboard/Controller Settings & Stereo Audio** | Build configurable `MultiPlayerInputRouter` (rebindable per-player keyboard maps + native browser Gamepad API polling, deadzone, invert, hot-plug disconnect pause), Controls & Controllers settings UI with conflict detection and live input tester, and stereo-panned dual ship audio (`-0.75` / `+0.75` + limiter) reusing Core's `createHullVoice` / `createIonVoices`. | `packages/core/`, `packages/mode-b/` | Phase 3 | Unit & browser tests for rebindable key isolation, conflict warnings, gamepad polling & disconnect pause, and audio silence/disposal on pause or bout end. |
| **5. Standalone Super Melee UI Flow** | Build bespoke Mode B Title Screen, Fleet Setup / Team Editor (presets + point-budget builder + arena/derelicts options), Between-Bout Ship Picker (showing survivor's carried-over hull & power), Pause/Disconnect modal, and Match Over summary with rematch flow. | `packages/mode-b/` | Phase 4 | End-to-end Vitest browser flow tests covering Title → Controls → Fleet Setup → Ship Pick → Bout → Carryover → Match Over → Rematch without touching Mode A routes. |
| **6. Performance Profiling & Release Readiness** | Add 2P dynamic split-screen workload (close merged dogfight + separated split fight + transition frames with mixed weapons and Fission exhaust) to `scripts/profile-fx.mjs`; confirm p95 < 3 ms effects budget and 60 fps; tune curated ship catalog point costs if needed. | `scripts/profile-fx.mjs`, `packages/mode-b/` | Phase 5 | Effects p95 < 3 ms, `pnpm verify`, `pnpm lint:fix && pnpm lint`, `pnpm check:specs`, `pnpm check:repo`. |

## Core acceptance scenarios (Gherkin)

```gherkin
Feature: Mode B Super Melee (dynamic split screen)

  Scenario: Deterministic 2P bout replay
    Given validated bout settings with two prebuilt ships, initial hull and power, and a fixed seed
    When Player 1 and Player 2 execute 180 ticks of independent thrust and weapons toggles
    And a fresh MeleeSimulation replays the same settings and dual-pilot input chunks
    Then both ships, their resources, active drones, and world bodies match step for step

  Scenario: Winning ship carries over hull and power into the next bout
    Given Player 1 and Player 2 each have two ships remaining in their fleets
    When Player 1 destroys Player 2's ship while retaining 42 hull and 115 power
    Then Player 2's destroyed ship is eliminated from Player 2's fleet
    And Player 1's ship stays active with 42 hull and 115 power when Player 2 selects their next ship

  Scenario: Simultaneous fatal tick produces mutual destruction
    Given both ships are at low hull during a bout
    When both ships receive fatal damage on the same simulation tick
    Then both ships are marked destroyed
    And both players select their next ship if ships remain in their fleets

  Scenario: Dynamic camera splits at 1× and merges back with hysteresis
    Given both ships are fighting close together in Shared View at 4× zoom
    When the ships accelerate apart beyond the 1× safe fit box
    Then the stage transitions to two independent 1×–8× L/R viewports
    And existing FX trails reproject into both viewports without clearing
    When the ships later close inside 82% of the 1× safe fit box for 0.25 simulation seconds
    Then the stage merges back into the single shared 1×–8× camera

  Scenario: Team allegiance governs drones, fission, and point defence
    Given Player 1 and Player 2 each launch drones and carry ion point defence
    When drones seek hulls and turrets acquire threats
    Then each drone pursues only the rival ship and ignores its own carrier
    And each ship's point defence targets rival drones and the rival ship, never its own drones

  Scenario: Custom keyboard and controller inputs stay isolated
    Given Player 1 uses custom keyboard bindings and Player 2 uses Gamepad 0
    When Player 1 toggles weapons while thrusting and Player 2 turns on Gamepad 0
    Then only Player 1's weapons state changes while both ships respond independently
    When Gamepad 0 disconnects mid-bout
    Then the bout pauses immediately and clears both players' held inputs

  Scenario: Mode B stays isolated from Mode A and ranked Survival
    Given Mode B is mounted as a standalone app in apps/web
    When a player visits Mode A's title screen or runs a ranked Survival replay
    Then Mode A's title screen, FlightDeck, touch controls, CHALLENGE, and replay outputs are unchanged
```

## Verification commands

Follow [`docs/development.md`](../development.md) and `AGENTS.md`:

| Check | Command | Purpose |
| --- | --- | --- |
| Format & lint | `pnpm lint:fix && pnpm lint` | Biome formatting and lint (never call Biome via `pnpm exec`). |
| Types & Svelte | `pnpm check:types` | TypeScript + `svelte-check` across all workspace packages. |
| Unit tests | `pnpm test` | Core, Mode A, and Mode B simulation, schema, allegiance, carryover, camera hysteresis, and replay tests. |
| Browser component tests | `pnpm test:browser:vitest` | Vitest browser tests for shared Core viewport components, dynamic split/merge layout, and Controls UI (never use raw Playwright as a gate). |
| Spec & repo contracts | `pnpm check:specs && pnpm check:repo` | Living spec lint and workspace boundary checks. |
| FX performance profile | `node scripts/profile-fx.mjs` | Verify p95 < 3 ms effects budget across merged, split, and transition frames. |
| Full verification | `pnpm verify` | End-to-end automated verification gate before commit/push. |

## Risk register

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| **Core extraction alters ranked Survival physics or breaks Mode A imports** | Medium | High | Keep ranked-only branches explicit; keep Mode A re-exports during transition; run `ranked-collision-baseline.test.ts` and `simulation.test.ts` after every extraction commit; never alter `CHALLENGE` or `firestore.rules`. |
| **Dynamic split ↔ merge oscillation near the 1× threshold** | High | Medium | Enforce `100%` split / `82%` merge hysteresis plus `0.25 s` continuous dwell timer and wrap-tick suppression; unit-test boundary oscillations across all arena speeds. |
| **`FxSurface` trail pop or frame spike on split/merge transition** | Medium | Medium | Pre-allocate both shared and split `FxSurface` canvases lazily on resize and seed via `FxSurface.reprojectFrom()`; profile transition frames explicitly in `scripts/profile-fx.mjs`. |
| **Dual `FX glow` CSS blur cost in split state** | Medium | Medium | Each split pane is half-width (~1× total pixels); hoist sky and planet caches so only one copy exists in memory; verify p95 < 3 ms in Phase 6. |
| **Laptop keyboard ghosting when both players share one keyboard** | High | Medium | Ship alternative keyboard presets (`WASD` + `Arrows`/`/`, `WASD` + `IJKL`, Numpad) and a live two-player key-rollover tester right inside Controls Settings. |
| **Gamepad API browser differences (axis indexing, trigger analog vs button)** | Medium | Low | Target W3C `"standard"` mapping first with fallback capture-by-press binding and configurable deadzone; pause safely on controller disconnect. |
| **Curated ship catalog point-cost imbalance** | Medium | Medium | Keep catalog definitions purely data-driven in Zod-validated config so costs and fittings can be tuned quickly without touching simulation code. |
