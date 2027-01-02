# 04 — Settled Decisions Log

All architectural, product, and UX decisions for Mode B v1 are locked below. `docs/mode-b-plan/` has no remaining open questions blocking living-spec authoring via `spec-writer`.

## Settled decisions (locked)

| ID | Topic | Locked decision |
| --- | --- | --- |
| **D1** | Package boundary & shared components | Create sibling **`packages/mode-b` (`@void-drift/mode-b`)**. Extract shared fleet, flight, combat, render-frame runtime **and** shared Svelte viewport components (`FlightLayers`, `FlightSky`, `GameField`, `FlightContacts`, `TurbulentBloomFilter`, hoisted sky/planet asset helpers) into **`@void-drift/core`**. |
| **D2** | App hosting, route & Title Screen | Mount Mode B as a **separate app** in `apps/web` at **`/melee`** (via `@void-drift/mode-b/astro`, parallel to Lab and ShipCAD) with its own **bespoke Title Screen**. Mode A's Title Screen stays untouched. |
| **D3** | Game mode & carryover | **Classic Star Control 2 Super Melee:** ship-by-ship fleet elimination in a **continuous arena**. When a bout ends with one survivor, stray projectiles/drones clear, the survivor holds its position, velocity, and exact carried-over hull & power in the same system, and the defeated player selects their replacement ship to warp in from a clear boundary bearing (`3, 2, 1, FIGHT`). On mutual destruction, both pick replacements and arrive at antipodal warp bearings. |
| **D4** | v1 Roster & starter teams | **7 canonical prebuilt ships (one per chassis)** with point costs + **2 starter teams** under a point budget (default `200 pts`), with custom team editing in Fleet Setup; expand catalog variants after v1. |
| **D5** | Ship-pick visibility | **Visible side-by-side fleet picker** with a `Random` button for v1 (blind/hidden pick deferred as an optional post-v1 enhancement). |
| **D6** | Opponents & arena hazards | **2P Human vs Human only** for v1. Seeded current-world star (yellow family + white dwarfs) and planets (`CURRENT_ARENA_RADIUS = 1600`); optional **Derelicts** toggle (Off by default). |
| **D7** | Mirror-match distinction | **Distinct P2 hull livery variant** across all 7 chassis + brief `P1`/`P2` world-space callouts during countdown. |
| **D8** | Dynamic split-screen camera & seam | **Dynamic `1×–8×` split screen:** single shared `1×–8×` camera whenever both ships fit within `1×`; splits to two independent `1×–8×` L/R viewports when separation exceeds `100%` of the `1×` safe fit box (or on wrap); merges back when separation stays below `82%` of the `1×` box for `0.25 s` (15 ticks, suppressed on wraps). Uses an **instant crisp `4 CSS px` center seam** and `FxSurface.reprojectFrom()` trail handoff. |
| **D9** | Touch & Mode A FlightDeck | **No touch support** and **no Mode A `FlightDeck`**. Mode B owns a bespoke minimal desktop/couch HUD (48 px top/bottom bars) compatible with Shared and Split views. Document this scope boundary explicitly in `docs/specs/mode-b/spec.md`; Mode A retains full keyboard and iPad landscape touch support. |
| **D10** | Controls & controllers | **Dedicated keyboard & controller (Gamepad API) settings** per player: device assignment, rebindable keys/buttons, deadzone, invert turn, conflict/rollover detection, live input tester, and immediate pause on controller disconnect. |
| **D11** | Audio perspective | **Stereo-panned dual ship voices** (`P1` left `-0.75`, `P2` right `+0.75`) summed through a shared limiter, gated by Sound option, reusing Core's [`createHullVoice`](../../packages/core/src/lib/sound/hull.ts#L8-L14) and `createIonVoices` unchanged. |

## Ready for Phase 0 (`spec-writer`)

All inputs needed to draft the governing living specs are settled:

1. `docs/specs/mode-b/spec.md` (plus child specs for Super Melee rules/catalog, dynamic split-screen camera/HUD, and keyboard/controller configuration).
2. Narrow boundary update to `docs/specs/game/spec.md` (or `docs/specs/core/`) reflecting the shared Svelte viewport components' home in `@void-drift/core`.
3. Independent review via `spec-reviewer` and human verification before Phase 1 code begins.
