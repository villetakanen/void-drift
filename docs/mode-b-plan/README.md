# Mode B Plan — Super Melee (Local 2-Player Dynamic Split Screen)

Plan for building **`@void-drift/mode-b`**, a standalone local 2-player Star Control 2–inspired **Super Melee** app mounted in `apps/web` (like Lab and ShipCAD), with a bespoke title screen, curated prebuilt ship fleets, dynamic `1×–8×` shared-to-split camera framing, and configurable keyboard/controller inputs.

## Baseline

| Field | Value |
| --- | --- |
| Branch | `feat/0-8-0` (latest active branch; `main` sits at `631f0ce` / `v0.8.5` on `2026-12-18`) |
| Commit | `eb53ddc` (`2027-01-01T19:36:37Z` — `refactor(game): retire the Mark II Escort Frigate`) |
| Preceding core prep | `b3246eb` (`refactor(core): move shared motion physics into core`) |
| Chassis roster | 7 chassis: `wasp`, `scout`, `fighter`, `fighter-mk2`, `corvette-mk1`, `fiddler`, `bug` ([`config.ts`](../../packages/mode-a/src/lib/config.ts)) |
| World ruleset | Current world rules (`CURRENT_ARENA_RADIUS = 1600`, compound hull contacts, yellow + white-dwarf systems). Unranked; never touches the [seasonal ruleset freeze](../specs/game/survival/spec.md#constraints), `CHALLENGE`, or `firestore.rules`. |

## Settled product direction

| Area | Decision |
| --- | --- |
| App & package | Separate app mounted in `apps/web` at **`/melee`** (like Lab/ShipCAD) with its own bespoke title screen; lives in `packages/mode-b` (`@void-drift/mode-b`). Shared runtime **and** shared Svelte flight components move to `@void-drift/core`. |
| Game structure | **Classic Star Control 2 Super Melee:** **7 canonical prebuilt ships (one per chassis)** with point costs, **2 starter teams** + custom team editing under a point budget; continuous-arena ship-by-ship elimination where the winner holds position and carried-over hull/power while the loser picks their replacement (visible side-by-side picker + Random button). |
| Opponents & arena | 2P Human vs Human only (v1); seeded current-world star + planets; optional Derelicts toggle (Off by default). |
| Camera & split | **Dynamic split screen:** single shared `1×–8×` camera whenever both ships fit at `1×`; splits into two independent `1×–8×` viewports (L/R) past `100%` of the `1×` box with an instant crisp `4 CSS px` seam; merges back below `82%` for `0.25 s` (suppressed on wraps). |
| Mirror matches | Distinct P2 hull livery variant across all 7 chassis + brief `P1`/`P2` countdown callouts. |
| Deck & touch | Bespoke Mode B HUD (does **not** reuse Mode A's `FlightDeck`). No touch support in Mode B. |
| Controls | Dedicated keyboard + controller (Gamepad API) configuration screen and bindings per player. |
| Audio | Stereo-panned dual ship voices (`P1` left `-0.75`, `P2` right `+0.75`) summed through a shared limiter, gated by Sound option. |

## Documents

| File | Purpose |
| --- | --- |
| [01-codebase-audit.md](01-codebase-audit.md) | Ground-truth audit of `feat/0-8-0` @ `eb53ddc`: reusable Core vs single-player Mode A couplings vs shared Svelte components to move to Core. |
| [02-architecture-and-boundaries.md](02-architecture-and-boundaries.md) | Package topology, Core runtime + Svelte component extraction, `SuperMeleeSimulation`, dynamic split-screen render/FX pipeline with `FxSurface` reprojection, configurable input/gamepad architecture, and stereo audio. |
| [03-game-design-and-ux.md](03-game-design-and-ux.md) | Super Melee fleet/carryover rules, curated prebuilt ship catalog model, bespoke title/team/ship-pick/match UX, dynamic split-screen HUD, and keyboard/controller settings design. |
| [04-open-questions.md](04-open-questions.md) | Record of all settled decisions plus the remaining granular design details to finalize before drafting living specs. |
| [05-implementation-roadmap.md](05-implementation-roadmap.md) | Phased execution order, ASDLC spec gates, Gherkin acceptance scenarios, verification commands, and risk register. |

## Target topology

```mermaid
flowchart TD
  Web["apps/web (static Astro host mounting Mode A, Mode B, Lab, ShipCAD)"]
  DS["@void-drift/design-system (tokens, Dialog, SegmentedControl, ActionGroup, ViewportNotice, Canvas API)"]
  ModeA["@void-drift/mode-a (1P Survival, Practice, Derelicts, Gauntlet, FlightDeck, Firebase scores)"]
  ModeB["@void-drift/mode-b (standalone Super Melee app: bespoke title, fleet editor, DuelSimulation, dynamic split screen, controller settings)"]
  Core["@void-drift/core (physics, Camera, Input, Gamepad, Renderer, FxSurface, ships, sound, shared combat runtime, shared Svelte viewport components)"]

  Web --> ModeA
  Web --> ModeB
  Web --> DS
  Web --> Core
  ModeA --> Core
  ModeA --> DS
  ModeB --> Core
  ModeB --> DS
  Core --> DS
```

## Non-negotiable guardrails

- **Zero ranked Survival regression:** Mode B never imports `@void-drift/mode-a` and never touches ranked Survival rules, `CHALLENGE`, or `firestore.rules`.
- **Browser-composited render model:** Both merged and split states draw through the `World` / `FX` / `FX glow` / `LFX` stack from the [render spec](../specs/game/render/spec.md), with zero per-frame pixel loops and per-viewport culling against the p95 < 3 ms [effects budget](../specs/game/render/effects/spec.md).
- **Deterministic replay:** One 60 Hz simulation (`STEP = 1/60`, 4 substeps) consumes validated dual-pilot inputs and reproduces identical bout/match state independently of split/merge camera state, rendering, or audio.
- **ASDLC sequence:** Finalize remaining sub-design details in [04-open-questions.md](04-open-questions.md) → draft and verify living specs via `spec-writer` + `spec-reviewer` → author Zod schemas → implement phases in [05-implementation-roadmap.md](05-implementation-roadmap.md).
