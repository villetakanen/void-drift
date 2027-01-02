# 03 — Game Design, Super Melee Flow, and UX

Design for **`@void-drift/mode-b`**, a standalone Star Control 2–inspired Super Melee app built with `@void-drift/design-system` tokens and components. Mode B has **no touch support** and **does not reuse Mode A's `FlightDeck`**.

## App structure and bespoke Title Screen

Mode B mounts as its own Astro app inside `apps/web` at **`/melee`** (parallel to Lab and ShipCAD, leaving Mode A's `/` title screen unchanged).

- **Bespoke Title Screen:** Displays the Void Drift mark (`∅·Δ`) with the Mode B Super Melee identity over a live procedural star/ship backdrop, offering:
  - **PLAY SUPER MELEE** (enters Fleet Setup / Team Select)
  - **CONTROLS & CONTROLLERS** (opens Mode B's dedicated keyboard/gamepad configuration screen)
  - **SOUND** toggle (reads/writes shared audio consent)
  - Link back to **VOID DRIFT (1P)** (`/`)
- **Viewport floor:** Desktop/couch-first (`>= 1024 × 640`, `4:3` or wider, matching Core's `isFlightSuitable`), with a clean `ViewportNotice` if resized below floor.

## Super Melee match flow

```mermaid
stateDiagram-v2
  [*] --> Title
  Title --> Controls: Configure keyboard / controllers
  Controls --> Title
  Title --> FleetSetup: Play Super Melee
  FleetSetup --> ShipPick: Both teams ready
  ShipPick --> Countdown: Active ship(s) selected
  Countdown --> Bout: 3-2-1-FIGHT
  Bout --> BoutResult: One or both ships destroyed (end of tick)
  BoutResult --> ShipPick: Losing player (or both on draw) picks next ship
  BoutResult --> MatchOver: One fleet has 0 ships remaining
  MatchOver --> ShipPick: Rematch (same teams)
  MatchOver --> FleetSetup: Edit teams
  MatchOver --> Title: Exit
```

### Curated prebuilt ship catalog (v1: 7 canonical builds + 2 starter teams)

Mode B v1 ships **7 canonical prebuilt ships (one per chassis)** with distinct tactical roles, fixed validated `Loadout`s, and **point costs** (final fittings and costs tuned in Lab before spec lock), expanding to additional tactical variants after v1:

| Canonical build (illustrative) | Chassis | Tactical archetype | Illustrative cost |
| --- | --- | --- | --- |
| **LHI Bug — Skirmisher** | `bug` | Ultra-cheap single-engine flanker | 10 pts |
| **LHI Wasp — Interceptor** | `wasp` | Agile ion striker with Light Ion Cannon | 15 pts |
| **Daehan Scout — Raider** | `scout` | Fast Plasma Rifle + Light Ion Cannon duelist | 20 pts |
| **Aegis Fighter — Line** | `fighter` | Balanced twin-weapon + extra battery generalist | 25 pts |
| **Advance Fighter Mk.2 — Striker** | `fighter-mk2` | High-aggression forward plasma/ion brawler | 30 pts |
| **Advance Corvette Mk.1 — Gunship** | `corvette-mk1` | Heavy angled-drive point-defence + cannon bruiser | 35 pts |
| **LHI Fiddler — Dreadnought** | `fiddler` | High-hull gravity-collector + heavy weapons anchor | 40 pts |

- **Fleet Setup screen:** Side-by-side P1 (left) and P2 (right) team panels:
  - Choose from **2 starter teams** (e.g. *Sol Allied* and *Frontier Raiders*) or edit slots directly from the 7-ship catalog up to the match **point budget** (default `200 pts`, configurable e.g. `100 / 200 / 300 pts`, duplicates allowed).
  - Match options in the center strip: **Arena** (`Seeded System` / `Sol` / `Sirius B`), **Derelicts** (`Off` default / `On`).
  - Both players navigate simultaneously with their configured keyboard or controller (mouse also works).

### Bout transitions and continuous-arena carryover

- **Opening bout:** Visible side-by-side `ShipPick` (with a `Random` button; blind/hidden pick deferred post-v1). Both chosen ships arrive at antipodal warp bearings (`θ` and `θ + π`, `20 u` inside `CURRENT_ARENA_RADIUS = 1600`, inward `600 u/s`) with a synchronized `3, 2, 1, FIGHT` countdown.
- **Survivor carryover (continuous arena):**
  - When P1 destroys P2 (or P2 dies to star/hull/power), stray projectiles and drones clear while **P1's surviving ship holds its position, velocity, and exact remaining `hull` and `power` in the same system**.
  - P2 selects their next ship from their remaining fleet slots (`ShipPick` overlay showing P1's surviving ship status and P2's remaining ships).
  - P2's replacement warps in at a clear boundary bearing (`20 u` inside the boundary, maximized clearance from planets and P1), followed by `3, 2, 1, FIGHT`.
  - On **Mutual Destruction (Draw)** (both die on the same simulation tick), both ships are marked destroyed and both players pick their next ship (entering at fresh antipodal bearings in the same system; if both fleets empty simultaneously, the match ends in a Draw).
- **Match Over:** Displays winning player, surviving ships, bout-by-bout kill log, and one-press **Rematch**, **Edit Teams**, or **Title**.

## Dynamic split-screen framing and bespoke HUD

### Camera behavior (`1×–8×` shared ↔ split)

| Ship separation | Viewport state | Framing behavior |
| --- | --- | --- |
| Fits inside full active box at `>= 1×` | **Shared View (1 viewport)** | One camera frames both ships + velocity lead, smoothly zooming between `1×` (far) and `8×` (close knife-fight). |
| Exceeds `1×` safe fit box (or wrap occurs) | **Split Screen (2 L/R panes)** | Splits cleanly into P1 (left) and P2 (right), each running its own `1×–8×` camera tracking its pilot and tightening toward the rival on approach. |
| Closes back inside `82%` of `1×` fit box for `>= 0.25 s` | **Merges back to Shared View** | Returns cleanly to one `1×–8×` shared viewport; `FxSurface` reprojects trails across both cuts so light never pops. |

### Bespoke minimal HUD (stable across Merged and Split)

Mode B replaces Mode A's 180 px side gutters and touch pads with thin, non-intrusive top and bottom **48 CSS px** strips so the viewport stays unobstructed in both Merged and Split states:

| Region | Left (P1) | Center (Shared) | Right (P2) |
| --- | --- | --- | --- |
| **Top bar (48 px)** | `P1` tag · Ship name · Hull bar · Power (`300%`) · Remaining fleet pips | Bout timer · `VIEW: SHARED / SPLIT` subtle indicator · Pause (`Esc`) | Remaining fleet pips · Hull bar · Power (`300%`) · Ship name · `P2` tag |
| **Bottom bar (48 px)** | Weapons state (`AUTO` / `OFF` / `LOW ENERGY` + bound key/button badge) · Zoom (`2.4×`) | Arena / star denomination (`DA2 Sirius B`) | Zoom (`1.8×`) · Weapons state (`AUTO` / `OFF` / `LOW ENERGY` + bound key/button badge) |
| **Center seam (Split only)** | — | Crisp `4 CSS px` divider (`--color-border`) separating P1 and P2 panes | — |

- **Flight Contacts:**
  - In **Shared View:** shows off-screen Star (and wrecks/cells if Derelicts On); both ships are already on screen.
  - In **Split View:** each pane shows its own SVG `FlightContacts` ring with a distinct **Rival** cue (pointing to the other player's ship in the rival's accent color), the **Star**, and optional wrecks/cells.
- **Mirror-match distinction:** Distinct P2 hull livery variant across all 7 chassis + brief `P1` / `P2` world-space callout markers during the 3-second countdown.

## Keyboard and controller settings (bespoke design)

Because Mode B has no touch controls and supports two simultaneous players on shared keyboards or gamepads, it ships a dedicated **Controls & Controllers** screen:

| Feature | Behavior |
| --- | --- |
| **Per-player device selector** | Independently assign `Keyboard` or any connected browser `Gamepad` (`Gamepad 0`, `Gamepad 1`, …) to P1 and P2. |
| **Rebindable actions (per player)** | `Turn Left`, `Turn Right`, `Forward Burn`, `Weapons Toggle`, plus `Invert Left/Right` toggle. Shared `Pause` binding (default `Escape` / Gamepad `Start`). |
| **Capture & conflict detection** | Click an action and press any key or controller button/axis to bind; warn immediately if P1 and P2 share the same key on the same keyboard or if a binding collides with `Pause`. |
| **Keyboard rollover safety** | Default presets separate key clusters (`P1`: `W`/`A`/`D` + `Left Shift`; `P2`: `↑`/`←`/`→` + `Right Shift` or `/`), plus alternative presets (`I`/`J`/`L` + `Space` or Numpad) for compact laptops without full arrow/shift rollover. |
| **Gamepad tuning** | Stick deadzone slider (`0.10`–`0.50`, default `0.25`), D-pad vs left-stick steering (both active by default), trigger/button burn option. |
| **Live input tester** | Small two-column live indicator in Controls Settings showing `L`, `R`, `F`, `LF`, `RF`, and `Weapons` lighting up in real time so both players verify hardware rollover and controller assignments before fighting. |
| **Persistence & disconnect safety** | Saved in `localStorage` under a Zod-validated Mode B key; disconnecting an assigned controller mid-bout immediately pauses the match and offers reconnect or switch to keyboard. |
