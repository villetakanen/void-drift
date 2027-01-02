# 02 — Architecture and Boundaries

## Package boundaries and Astro app mounting

Mode B lives in **`packages/mode-b`** (`@void-drift/mode-b`) as a sibling game package and mounts as its own standalone application inside `apps/web` via an Astro integration (`@void-drift/mode-b/astro`), following the existing pattern in [`packages/ship-cad/`](../../packages/ship-cad/) and [`apps/web/astro.config.mjs`](../../apps/web/astro.config.mjs#L9-L113).

- `@void-drift/mode-b` depends only on `@void-drift/core` and `@void-drift/design-system`.
- `@void-drift/mode-b` **never** imports `@void-drift/mode-a`, Firebase, or `apps/web`.
- Mode A's Title Screen (`/`), `FlightDeck.svelte`, touch pads, Hangar store, and ranked Survival remain untouched.

### Extraction from `mode-a` and `apps/web` → `@void-drift/core`

| Layer | Moved from | Target in `packages/core/src/` | Consumer impact |
| --- | --- | --- | --- |
| Fleet catalog & schemas | `packages/mode-a/src/lib/` (`schemas/loadout.ts`, `schemas/ion.ts`, `schemas/ship-profile.ts`, `schemas/gravity.ts`, `config.ts`, `tuning.ts`, `tuning.json`, chassis defs, `stabilizers.ts`) | `packages/core/src/fleet/` | `mode-a` re-exports to keep existing imports green. |
| Mounted flight & gravity collection | `packages/mode-a/src/lib/` (`build-flight.ts`, `gravity-collection.ts`, `stepMountedActor`) | `packages/core/src/flight/` | Continues commit `b3246eb`. |
| Combat runtime | `packages/mode-a/src/lib/` (`targeting.ts`, `drone-*`, `fission-contact.ts`, `flight-contacts.ts`, `plasma-vent-area.ts`, `ship-forward-contacts.ts`, weapon subsystem split from `salvage.ts`) | `packages/core/src/combat/` | Generalized with `teamId` allegiance (`PLAYER_BODY_ID` remains a Mode A constant). |
| Build art, FX & flight frame | `packages/mode-a/src/lib/` (`build-renderer.ts`, weapon/engine/utility art, `flight-frame.ts`, `gravity-fold-fx.ts`, `plasma-*-fx.ts`, `drone-fx.ts`) | `packages/core/src/render/` | `FlightFrame` consumes read-only `FlightRenderScene`; `build-renderer.ts` adds P2 livery across all 7 chassis. |
| Shared Svelte viewport components | `apps/web/src/components/` (`FlightLayers.svelte`, `FlightSky.svelte`, `GameField.svelte`, `FlightContacts.svelte`, `TurbulentBloomFilter.svelte`, `fx-glow.ts`, `sky-tile.ts`) + `apps/web/src/lib/` (`game-field.ts`, `flight-contact-projection.ts`, `assets/planet-appearances.ts`, `assets/habitable-materials.ts`, `assets/flight-sky/`) | `packages/core/src/components/` & `packages/core/src/lib/assets/` | Exported from `@void-drift/core` (and `@void-drift/core/*.svelte` subpath exports, matching `@void-drift/design-system`). Mode A, Mode B, and Lab compose them directly. |

## Simulation architecture (`@void-drift/mode-b`)

### Symmetric `MeleeActor` and `SuperMeleeMatch`

Mode B splits cleanly into two deterministic layers:

1. **`SuperMeleeMatch` (match & fleet state machine):**
   - Owns both players' fleet rosters (`MeleeFleetSlot[]`: ship catalog ID, remaining `hull`, remaining `power`, `status: "ready" | "active" | "destroyed"`).
   - Tracks match phase: `TITLE` → `FLEET_SETUP` → `SHIP_PICK` → `COUNTDOWN` → `BOUT` → `BOUT_RESULT` → `MATCH_OVER`.
   - **Carryover rule:** When a bout ends with one survivor, the survivor's remaining `hull` and `power` (clamped to `[1, maxHull]` / `[0, capacity]`) persist into the next bout in the same continuous arena (see [03-game-design-and-ux.md](03-game-design-and-ux.md#bout-transitions-and-continuous-arena-carryover)). Only the defeated player picks their replacement ship; on mutual destruction, both players pick.
2. **`MeleeSimulation` (fixed 60 Hz bout physics & combat):**
   - Runs at `STEP = 1 / 60`, `SUBSTEP_COUNT = 4` (`SUBSTEP_DT = STEP / 4`), current world rules (`CURRENT_ARENA_RADIUS = 1600`).
   - Holds symmetric `[p1, p2]` `MeleeActor` objects (identical structure; distinct `bodyId` and `teamId`), shared `star`, `planets`, optional `DerelictEncounter`, shared `DroneFlight`, and shared `FissionFlight`.
   - **Simultaneous acquisition & resolution:** Every substep calls `acquireFleetTargets()` once across both ships before either fires, resolves solid impacts in one `CollisionWorld.resolve()` pass, and applies all weapon, drone, fission, ram, and solar-burn damage before testing round end — eliminating any P1/P2 tick-order bias.
   - **Continuous-arena carryover:** When a bout ends with one survivor, stray projectiles/drones clear while the survivor retains its exact world position, velocity, rotation, `hull`, and `power` in the same planetary system; the loser's replacement warps in from a clear boundary bearing (`20 u` inside `CURRENT_ARENA_RADIUS`, inward `600 u/s`) for the `3, 2, 1, FIGHT` countdown. On mutual destruction, both replacements warp in at antipodal bearings.

### Zod schemas (`packages/mode-b/src/schemas/`)

Author schemas before runtime implementation:

| Schema | Responsibility |
| --- | --- |
| `MeleeShipDefSchema` | Prebuilt ship entry: `id`, `name`, `role`, `cost` (positive int), `loadout: LoadoutSchema`, `summary`. |
| `MeleeFleetSchema` | Player team: `name`, `shipIds` (validated against catalog), `totalCost <= budget`. |
| `MeleeMatchConfigSchema` | `seed`, `budget`, `p1Fleet`, `p2Fleet`, `derelicts` (boolean, default `false`), `starSelection` (`"seeded" | "sol" | "sirius-b"`), `ion`. |
| `MeleeTickInputSchema` | `{ p1: PilotInput, p2: PilotInput }` (`leftThruster`, `rightThruster`, `toggleWeapons?`). |
| `MeleeReplaySchema` | Array of `{ ticks, p1, p2 }` chunks + initial bout snapshot (`p1Hull`, `p1Power`, `p2Hull`, `p2Power`) for exact deterministic bout replay. |
| `ControlBindingSchema` | Per-player keyboard bindings (`left`, `right`, `forward`, `weaponsToggle`, `invert`) + optional gamepad binding (`gamepadIndex`, `axes`, `buttons`, `deadzone`) persisted in `localStorage` with safe fallback. |

## Dynamic split-screen camera and render pipeline

### How `1×–8×` dynamic split/merge works

Void Drift defines `1×` zoom as `0.5 CSS px / world unit` ([`Camera.ts`](../../packages/core/src/lib/physics/Camera.ts#L12)).

Let the full active stage box be `W × H` CSS pixels (after top/bottom HUD strips). At `1×`, one shared view covers `2W × 2H` world units (e.g. `2560 × 1248 u` on `1280 × 720`, `3840 × 1968 u` on `1920 × 1080`).

```mermaid
stateDiagram-v2
  [*] --> Shared: Both ships fit within 1× active box
  Shared --> Split: Ship span > 100% of 1× safe fit box
  Split --> Shared: Ship span < 82% of 1× safe fit box for >= 0.25 s (no wrap)
```

1. **Shared (Merged) Camera (`mode === "shared"`):**
   - Center tracks the midpoint of P1 and P2, eased with velocity lead (using the same continuous critically damped smoothing philosophy as Core's `Camera`).
   - Desired zoom fits both ships + clearance margin (`margin = max(hullRadius) + leadPadding`) inside the full active box, clamped continuously to **`[1×, 8×]`** (matching Void Drift's `1×–8×` zoom ladder!).
   - When both ships fight close together, the shared camera zooms smoothly up toward `8×`.
   - When ships pull apart until required zoom hits **`1×`** and separation still exceeds the `1×` safe box (or either ship wraps across the arena boundary to the opposite side), the controller switches immediately to **`Split`**.
2. **Split Cameras (`mode === "split"`):**
   - Two independent Core `Camera` instances (`camP1` on left half, `camP2` on right half), each running `1×–8×` framing on its own ship (speed-based `1×–8×` zoom + look-ahead pan; target tightening toward the rival when closing).
   - **Hysteresis for merge:** Merge triggers only when the unwrapped P1–P2 bounding box fits strictly inside **`82%` of the `1×` shared safe box** continuously for **`0.25 s`** (15 simulation ticks), preventing rapid split/merge flicker at the threshold or across antipodal wraps.
   - **Smooth visual transition:** On split, the two split `FxSurface` buffers call `reprojectFrom(sharedFxSurface, paneCameraMatrix)` so live plumes, sparks, and fission tracks continue seamlessly across the cut; on merge, the shared `FxSurface` seeds from the active split viewports (and camera pose starts from the midpoint of the two ships at `1×`).

### Rendering pipeline topology

```mermaid
flowchart LR
  Sim["MeleeSimulation (1 authoritative 60 Hz world)"]
  Sky["Shared Prepared Sky URL (baked once per bout)"]
  Planets["Shared BodyAppearances (1 offscreen cache)"]
  Fission["Shared FissionExhaust (captured once per sim.step)"]

  Sim --> Ctrl["DynamicViewportController (Shared ↔ Split hysteresis)"]
  Sky --> Stage
  Planets --> Stage
  Fission --> Stage

  subgraph Stage["SplitScreenStage.svelte"]
    direction TB
    SharedPane["Shared Pane (active when Merged: 1 Camera, 1 FxSurface, 1 FlightLayers)"]
    SplitPanes["Split Panes (active when Split: 2 Cameras, 2 FxSurfaces, 2 FlightLayers, 2 Rival FlightContacts)"]
  end

  Ctrl --> SharedPane
  Ctrl --> SplitPanes
```

### Performance budget

- **Merged state:** Identical cost to 1P full screen (`1` `FlightLayers` stack, `1` `FxSurface`, `1` `FX glow` copy). Split canvases are idle and skipped completely.
- **Split state:** Each pane is half-width (`(W - 4) / 2 × H`), so total backing pixel count across both panes equals **~1×** a single full-screen stage; the shared canvas is idle and skipped completely.
- **Zero duplicated asset prep:** Sky tile worker (`1536×1536`) and planet materials prepare **once per bout** at the host level.
- **Budget target:** p95 < 3 ms total effects time and 60 fps in both Merged and Split states, including the split/merge transition frame (verified via a dedicated 2P dynamic-split workload in `scripts/profile-fx.mjs`).

## Input & controller architecture

Mode B requires a clean, configurable **Input Binding & Device Router** in `@void-drift/core` (or shared input module):

- **Normalized pilot actions:** Both keyboard and gamepads resolve into the exact same 5-action model (`L`, `R`, `LR`, `LF`, `RF`) + `toggleWeapons` edge event + shared `pause` event, so replays never depend on input device.
- **Keyboard channel:** Accepts per-player `KeyMap` (`left`, `right`, `forward`, `weaponsToggle`) via a single `window` listener pair; enforces per-player standalone-key release rules (so P1 thrusting never cancels P2's weapons toggle) and conflict checking in Settings.
- **Gamepad channel (native browser Gamepad API, zero dependencies):**
  - Polled once per animation/tick step (`navigator.getGamepads()`).
  - Supports assigning `Keyboard`, `Gamepad 0`, `Gamepad 1`, etc. independently to P1 or P2.
  - Configurable analog stick deadzone (default `0.25`) + D-pad digital turn + customizable burn/thrust trigger/button + weapons toggle button + Pause/Start button.
  - Hot-plug detection (`gamepadconnected` / `gamepaddisconnected`): disconnecting an active player's controller immediately pauses the bout (just like window blur) and surfaces a clear reconnect/rebind prompt.

## Audio architecture

Reuses Core's [`createHullVoice`](../../packages/core/src/lib/sound/hull.ts#L8-L14) and `createIonVoices` with zero changes to Core sound DSP:

```mermaid
flowchart LR
  P1H["P1 HullVoice"] --> P1Pan["StereoPanner (pan = -0.75)"]
  P1I["P1 IonVoices"] --> P1Pan
  P2H["P2 HullVoice"] --> P2Pan["StereoPanner (pan = +0.75)"]
  P2I["P2 IonVoices"] --> P2Pan
  P1Pan --> Mix["Master Gain (-3 dB) + Limiter"]
  P2Pan --> Mix
  Mix --> Dest["AudioContext.destination"]
```

- P1 remains panned left (`-0.75`) and P2 right (`+0.75`) in both Merged and Split states so audio identity never jumps when the camera splits or merges.
- Gated by the Sound setting; both channels silence immediately on pause, bout end, visibility loss, or controller disconnect.
