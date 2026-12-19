---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-14T07:11:20Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-14T07:33:34Z"
---

# Speed Camera

## Blueprint

### Context

Speed camera is a personal preference for live flight. It frames
the ship within a view whose scale responds to speed: slow flight brings the
view closer; fast flight opens it. The ship rests behind the view centre,
opposite its direction of travel, so more of the view is ahead of it. The camera
takes a moment to get there, so velocity changes show as travel on screen. The
experiment asks whether this makes flight easier to read while preserving the
sensation of speed.

The star, enemies and other objects may leave the view. Only the player's ship
is a required framing subject, except in the entrance view at the start of a
new run, which shows the star and the ship together. The tradeoff is less arena awareness in exchange
for a speed-responsive view around the ship. This feature is experienced in the actual game;
it requires no Lab study or study registry entry. Human playtesting stays outside
the repository and is not an acceptance gate or evidence requirement.

### Architecture

- `packages/mode-a/src/lib/schemas/settings.ts` defines `speedCamera` as a
  boolean personal setting with default `false`. Changes to this data contract
  are schema-first.
- `apps/web/src/lib/stores/settings.ts` persists the setting under the existing
  `void-drift:settings` key and validates stored input through `SettingsSchema`.
  Older settings without this field retain their other valid choices and use Off.
- Mode A's `Settings` composes the shared Switch for the
  preference in Options.
  Mode A's `FlightDeck` selects camera behaviour from the
  live store; it does not expose a settings control.
- `packages/design-system/src/Switch.svelte` supplies the shared binary
  control in Options. The [design system](../../../design-system/spec.md)
  defines its appearance and interaction.
- `packages/core/src/lib/physics/Camera.ts` contains framing and the shared camera
  transform. Speed camera consumes ship position, world velocity, elapsed
  simulation time, the fitting box, a radius and the CSS pixels per
  logical unit supplied by FlightDeck. On a new run FlightDeck also supplies the
  star's position and radius for the entrance view.
- The camera is handed a fitting box to fit things into, and a radius.
  [Game screen](../../game-screen/spec.md) says what they are in the game. The
  box is not necessarily square. Camera offsets and safe bounds use it in
  logical units; the view still fills the whole viewport.
- [Options](../../options/spec.md) defines device persistence and fallback.
  [Camera](../../../core/camera/spec.md) states the
  invariants that hold for every camera.
  Speed camera changes presentation only, in every playable flight mode,
  independently of [Playground](../../playground/spec.md).
- The preference is not a simulation setting, replay input, scoring field or
  Firestore field. It changes neither ranked eligibility nor submission.

### Constraints

#### Preference and access

- Options shows **Speed camera** with an On/Off Switch and the explanation:
  “Zooms by speed alone. Off also widens the view to keep the closest target in sight.”
- A fresh device starts Off. On selects speed framing. The choice survives
  reloads and subsequent runs.
- Options is the only UI location for this preference. The Pause dialog contains
  no settings controls, including Speed camera. Its Settings navigation action
  leads to the separate Options page. Changing the preference requires no save
  action. Active flight keeps its existing controls.
- Pointer, keyboard and touch operate the switch. Its accessible name and
  checked state communicate the setting without relying on colour.
- Missing or invalid stored settings fall back safely according to Options;
  unavailable storage leaves the game playable with defaults.
- The feature exposes one binary choice. Curve, zoom and smoothing parameters
  belong to implementation tuning, rather than player-facing sliders.

#### Zoom readout

- The camera gives a zoom label, which
  [Game screen](../../game-screen/spec.md) shows as the ZOOM readout.
- The readout shows only `1×`, `2×`, `4×` or `8×`, naming the four inward
  levels. During continuous outward zoom it holds the upper label:
  `8×` until `4×` is reached, then `4×` until `2×`, then `2×` until `1×`.
  Exact levels show their own label; intermediate or decimal values and
  nearest-level rounding are never shown. Inward cuts show the reached level.
  The entrance view, which is wider than `1×`, shows `1×`.
- This is a passive display. It changes neither the camera's actual scale nor
  its timing.

#### Speed and zoom

- Speed is the magnitude of the ship's world velocity. Heading, thrust input,
  angular velocity and distance from the star do not directly select zoom.
  A wrap does not count as a burst of speed.
- At rest and at low speeds up to 100 world units per second, the desired view
  is the close view. This low-speed band makes the 8× cut eligible while small
  drift or gravity-driven motion remains, rather than requiring exact rest.
  Above it, desired visible world extent increases continuously and monotonically
  between finite close and wide limits. Desired magnification is 8× through
  100 units per second, 4× at 200, 2× at 300 and 1× at 400, with continuous
  geometric interpolation between those speed points. Thus each closer inward
  level can qualify throughout the speed range up to its corresponding point.
  The initial wide-view threshold is 400 world units per second, covering the
  usual 200–400 propulsion-speed range. The 600-unit-per-second
  starting velocity is already above that threshold and uses the widest demand.
  Speed above the threshold keeps the wide limit. This is camera tuning, not
  a ship speed limit or a change to the starting velocity.
- Outward zoom follows this continuous speed demand with ease-in and ease-out:
  a new outward movement starts with zero scale-change rate, builds gently and
  slows as it settles. It responds on the first active step without an eligibility
  delay, stays monotonic toward a fixed demand and never overshoots. Retargeting
  may stop widening but cannot introduce continuous inward motion.
  The outward response uses simulation time and freezes while simulation is
  stopped. The demand curve favours keeping close views available at propulsion
  speeds. During widening, screen-space travel rate may decrease as magnification
  falls; a monotonically increasing `speed × desired zoom` is not required.
- Inward zoom uses four fixed levels, named `1×`, `2×`, `4×` and `8×`. They
  are 0.5, 1, 2 and 4 CSS pixels per world unit on every screen; each is twice
  the one before. The amount of world shown at a level follows the size of the
  screen. Desired magnification in the speed points above is measured in these
  levels: `1×` is 0.5 CSS pixels per world unit. The closest level is subject
  to hull containment.
- When speed demand permits a closer view, hold the current scale. The next
  candidate is the smallest inward level strictly above the current scale,
  including when outward zoom has left the camera between levels. A candidate
  is eligible only while its magnification is no greater than the continuous
  speed demand permits and it can contain the ship safely.
- The same candidate must remain eligible for 1.5 continuous seconds of active
  simulation time before one instantaneous inward cut. Reset the timer after
  each cut; reaching several eligible levels still requires a separate 1.5-second
  wait per level. Hold between cuts, without inward interpolation or a final
  continuous creep towards the demand. If no closer level is eligible, hold.
- Increasing speed cancels pending inward eligibility time. Losing eligibility
  or changing candidate also resets it. Sustained constant speed may qualify
  for an inward cut; acceleration cannot inherit a timer from earlier braking.
  A demand for a wider view starts smooth outward zoom immediately.
- Each inward cut is a direct scale change, with no blackout, flash or fade.
  Adjust camera position simultaneously so the ship retains its screen position
  across the scale change. Ordinary follow panning continues independently;
  containment corrections take precedence if the larger hull needs more room.
- The continuous demand curve is monotonic; the actual view is intentionally
  history-dependent because of holds and cuts. A single monotonic settled
  `speed × actual zoom` function is not required across inward step thresholds.
- The mapping uses shared world-speed units across ships. Changing chassis or
  loadout does not independently change framing at the same position and velocity,
  except where hull containment requires it.

#### Ship placement and motion

- Speed selects zoom. The ship's own motion alone drives pan. Heading does not
  select a screen position, and camera motion never feeds back into the ship.
- The ship rests behind the view centre, opposite its direction of travel, so
  more of the view is ahead of it.
- The resting offset is `R / 4 × min(speed, 600) / 600`, where `R` is the radius
  the camera is given and speed is in world units per second. It is zero at rest, grows linearly and is a quarter
  of `R` at 600 units per second and above.
- The resting offset is a screen-space distance. It has the same length in
  every direction of travel and at every zoom level.
- The camera takes a moment to reach the resting position. Under thrust the
  ship first moves forward on screen; the camera then overtakes it and the ship
  settles behind the centre. Braking brings the ship back toward the centre. A
  reversal sends it across the view.
- The response to a change of travel direction is slow, so an orbiting ship
  reads as the view looking into the turn.
- Pan estimates travel from successive ship positions over active simulation
  time. The displacement of a wrap is not ship travel; a reset
  establishes a fresh position baseline.
- Once velocity stays constant, including the 200–400 propulsion-speed range
  and 600-unit-per-second arrival, the ship settles at the resting position for
  that velocity while continuing to travel. This applies to diagonal travel too.
- A stopped ship settles at the exact centre.
- The follow response uses simulation time and is frame-rate independent.
  A subpixel residual settles exactly at the resting position; following does
  not retain a further screen offset indefinitely.
- The fitting box remains the containment boundary. There is no dead zone.
  Hull containment takes precedence over the resting offset: safety corrections
  can move the view immediately to keep the hull in bounds.
- After a reset the ship starts at the resting position for its velocity. Across
  a wrap the ship keeps its screen position. A new run starts from the
  entrance view, centred between the star and the ship.
- Outward zoom is smooth and frame-rate independent. Zoom changes anchor the
  ship's current screen position independently of ordinary pan; containment
  corrections take precedence. Inward cuts retain their simulation-time eligibility.
- At constant velocity, scale and screen placement settle, with a moving ship
  at its resting position and a stopped ship at the exact centre.
  The camera does not rotate the world.
- On every rendered flight frame, the ship's body stays wholly within a safe
  inset of the fitting box. The inset includes the projected hull bounds and
  positive clearance from the box's edges. Visibility takes precedence over
  easing during acceleration, reversal, resize and preference changes; effects
  such as exhaust are not part of this containment guarantee.
- If the current zoom leaves insufficient room for the ship and clearance,
  framing widens enough to fit before applying follow pan. Safety
  can override the ordinary close limit and pan placement.

#### Transitions and lifecycle

- Selecting Speed camera during a run starts from the current view: it
  preserves the current camera transform, and on the next active simulation
  steps the rules of this contract apply from there while maintaining ship
  visibility. It uses smooth outward zoom or timed inward cuts as appropriate,
  with a fresh inward timer; it does not introduce a continuous inward
  transition.
- Deselecting Speed camera during a run leaves the current view in place and
  clears the inward timer.
- While paused, hidden or interrupted by loss of flight suitability, camera
  motion freezes with simulation time. A preference change while paused is
  retained and applied on Resume; elapsed wall-clock time advances neither the
  transition nor inward eligibility.
  Resume continues any retained eligibility time unless the preference changed.
- A new run or reset reframes immediately at the ship's resulting position and
  velocity, clearing stale pan history and inward eligibility time. A reset
  starts the ship at the resting position for its velocity and sets scale
  directly from continuous speed demand.
- The camera is told when a jump of the ship's position is a wrap. Across a
  wrap the ship keeps its screen position, the view keeps its scale and pending
  inward eligibility time carries across. The wrap is neither ship travel nor a
  burst of speed, and the camera never sweeps across the world to catch up with
  it.
- A new run, when the ship enters a star system, starts with the entrance view.
  Its first view shows the whole star and the whole ship within the safe bounds
  of the fitting box, whatever the system's size and the box's size. Its scale is the
  wider of the speed demand and the closest scale that contains both bodies.
- When the entrance view is wider than `1×`, the camera holds it for 1.5
  seconds of active simulation time and then cuts to `1×`. Speed always permits
  `1×`, so neither speed nor acceleration delays or cancels this cut; Pause
  freezes it. After the cut the ordinary rules apply: later levels follow speed
  demand one inward cut at a time, and outward zoom never goes wider than `1×`.
  When the entrance view is already `1×` or closer, there is no entrance cut,
  and the normal speed rules apply from the start.
- A change of the fitting box recomputes placement from the new box and restores safe
  containment immediately and clears inward eligibility time.
  [Game Screen coverage and recovery](../../game-screen/spec.md#coverage-and-recovery)
  governs interruptions when the viewport becomes unsuitable.
- All world passes use the same camera transform. World-fixed effects retain
  their positions and ages; the deck remains outside the transform. Background
  stars cover the full stage throughout outward zoom, inward cuts and transitions.

#### Tuning boundaries

Safe clearance, outward easing and how quickly the camera reaches the resting
position are implementation tuning choices within this contract.
The speed-demand points are 8× through 100 u/s, 4× at 200 u/s, 2× at 300 u/s
and 1× at 400 u/s, with geometric interpolation between them.
Four levels of 0.5, 1, 2 and 4 CSS pixels per world unit, the entrance view and
1.5 seconds of continuous eligibility per inward cut define this experiment;
changing them requires updating this contract.
Define tuning together with finite values and meaningful units. How quickly the
camera reaches the resting position is adjustable within the containment
rule. These choices do not block implementation or add new settings. Changing
speed-selected zoom, the size or saturation of the resting offset, ship-only framing,
fixed world orientation or scoring independence changes the feature contract.

## Contract

### Definition of Done

- SC1: Options shows the shared, accessible Speed camera Switch and reads and writes the persisted preference. The Pause dialog
  contains no settings controls.
- SC2: Fresh and legacy settings select Off; a legacy valid Invert controls
  choice survives adding the missing field. Invalid storage cannot block flight.
- SC3: On widens smoothly from continuous speed demand and tightens only through
  the four specified levels. Each inward cut requires 1.5 continuous
  seconds of eligibility, advances one level and resets its timer. Acceleration
  cancels pending time; outward demand is never blocked by that timer.
- SC4: Velocity changes let the ship move visibly on screen. With any constant
  velocity, including diagonal travel, the ship settles behind the view centre,
  opposite its direction of travel, at `R / 4 × min(speed, 600) / 600`: an
  eighth of `R` at 300 world units per second and a quarter of `R` at 600 and
  above, in every direction and at every zoom level. A stopped ship reaches the
  exact centre. Heading does not select pan.
- SC5: Constant velocity settles without oscillation. Equivalent elapsed
  simulation time gives equivalent camera response at different render rates.
- SC6: The ship body remains within the safe bounds of the fitting box during ordinary
  flight, reversals, wraps, resizes and preference changes in suitable viewports.
- SC7: The camera reads the preference from the store without exposing it in
  Pause. Selecting Speed camera during a run starts from the current view.
- SC8: Pausing freezes camera motion. A reset starts the ship at the resting
  position for its velocity. Across a wrap the ship keeps its screen position
  and the view keeps its scale, without a sweep.
- SC9: Physics, inputs, replay outcome, scoring eligibility and submitted score
  data are independent of this preference in all flight modes.
- SC10: World and screen coordinates round-trip through outward zoom and inward cuts;
  effects stay world-anchored, background coverage is complete and deck geometry
  remains fixed.
- SC11: Inward cuts preserve the ship's screen position except for required
  containment corrections and introduce no blackout, flash, fade or inward easing.
- SC12: Pause freezes eligibility and a wrap carries it across; reset, resize
  and preference changes clear it. Selecting Speed camera during a run obeys
  the same inward hold-and-cut rules.
- SC13: With Speed camera On, the ZOOM readout shows only 1×, 2×, 4× or 8×. Outward motion retains each upper label
  until the next lower level is reached.
- SC14: Speed demand allows 8× through 100 u/s, 4× through 200 u/s and 2×
  through 300 u/s, reaching 1× at 400 u/s. The 600 u/s arrival uses widest demand
  without changing ship physics.
- SC15: The levels are 0.5, 1, 2 and 4 CSS pixels per world unit, each twice
  the one before, and do not depend on the stage's size.
- SC16: The first view of a new run contains the star and the ship on small and
  large stages. When that view is wider than 1×, it cuts to 1× after 1.5 seconds
  of active time, whatever the speed does; otherwise no entrance cut occurs.

### Regression guardrails

- Keyboard and iPad landscape touch controls remain connected to the game loop.
- Speed camera and Playground remain separate preferences with separate meaning.
- Camera state never feeds into simulation state or random-number consumption.
- The fitting box remains a fitting boundary, not a rendering clip.

### Scenarios

```gherkin
Scenario: Accelerate and coast
  Given Speed camera is On and the ship is at rest at the view centre
  When the ship accelerates to the right and then coasts at constant velocity
  Then the view widens continuously within its limits
  And the ship first moves right of the view centre
  And the camera overtakes it and the ship settles left of the view centre
  And scale and placement settle while velocity stays constant

Scenario: Zoom labels hold until the next outward level
  Given Speed camera is On and the scale is the 8× level
  When outward zoom passes through 6×
  Then the left gutter still shows ZOOM 8× below Hull and Power
  When actual scale reaches 4×
  Then the readout shows 4× until actual scale reaches 2×
  And it then shows 2× until actual scale reaches 1×
  And it never shows a decimal value or rounds to the nearest level

Scenario: Enter a star system on a small screen
  Given Speed camera is On
  And the view that contains the star and the arriving ship is wider than 1×
  When a new run starts
  Then the first view shows the whole star and the whole ship
  And ZOOM shows 1×
  When 1.5 seconds of active time pass, even while the ship accelerates
  Then the camera cuts to 1×, which is 0.5 CSS pixels per world unit

Scenario: Enter a star system on a large screen
  Given Speed camera is On
  And the 1× view already contains the star and the arriving ship
  When a new run starts
  Then the first view shows the whole star and the whole ship
  And there is no entrance cut

Scenario: Levels are the same on every screen
  Given Speed camera is On on two screens of different size
  When each view settles at the 1×, 2×, 4× and 8× levels in turn
  Then both show 0.5, 1, 2 and 4 CSS pixels per world unit
  And the larger screen shows more of the world at each level

Scenario: Constant diagonal travel settles behind the centre
  Given Speed camera is On and the ship travels diagonally at a constant 600 u/s
  When the camera reaches the resting position
  Then the ship rests a quarter of the arrow circle's radius from the view centre
  And it lies opposite its direction of travel while continuing to travel
  And the distance equals that for horizontal travel at the same speed

Scenario: The resting offset grows with speed and saturates
  Given Speed camera is On and the ship coasts at 300 u/s
  And it rests an eighth of the arrow circle's radius behind the view centre
  When it accelerates to 900 u/s along the same line and settles
  Then it rests a quarter of the arrow circle's radius behind the view centre

Scenario: The resting offset is the same at every zoom level
  Given Speed camera is On and the ship rests behind the view centre at constant velocity
  When an inward cut changes the zoom level without a change of velocity
  Then the ship settles at the same screen position

Scenario: Orbit the star
  Given Speed camera is On and the ship follows a steady circular orbit
  When its direction of travel turns through a full circle
  Then its position swings gradually around the view centre
  And the view shows more space on the side the ship is turning toward

Scenario: Aim while drifting
  Given the ship is drifting right with Speed camera On
  When its heading changes without changing its velocity
  Then its zoom demand and follow-pan behaviour remain unchanged

Scenario: Brake to rest
  Given the ship is moving quickly with Speed camera On
  When its speed falls to zero
  Then the current scale holds for 1.5 seconds before cutting one level closer
  And each subsequent inward cut requires another 1.5 seconds
  And the stopped ship gradually returns from behind the view centre
  And it settles at the exact centre
  And each cut preserves its screen position unless containment requires correction

Scenario: Brief slowdown followed by acceleration
  Given an inward candidate has been eligible for less than 1.5 seconds
  When the ship accelerates again
  Then the pending inward timer resets and no delayed inward cut occurs
  And any demand for a wider view starts smooth outward zoom immediately

Scenario: Outward zoom stops between inward levels
  Given the current scale is 1.6 times the 1× level after outward zoom
  And continuous speed demand permits 2× but not 4×
  When speed stays constant for 1.5 seconds
  Then the camera cuts directly to 2× and resets the timer
  And it holds at 2× without creeping inward
  And there is no blackout or flash

Scenario: Pause does not qualify an inward cut
  Given an inward candidate has been eligible for one second
  When I pause for ten seconds and resume without changing the preference
  Then another 0.5 seconds of continuous eligibility is required before the cut

Scenario: Reverse suddenly
  Given the ship is moving quickly with Speed camera On
  When its velocity reverses
  Then the ship travels across the view
  And it settles behind the view centre for its new direction of travel
  And the ship body remains within the safe active bounds on every frame

Scenario: Change the preference in Options
  Given I open Options
  When I turn Speed camera On and start a flight
  Then the flight uses speed framing
  When I open Pause
  Then the dialog contains no settings controls
  And Settings is a navigation action to the separate Options page

Scenario: Wrap at high speed
  Given Speed camera is On and the ship crosses the arena edge
  When the simulation wraps the ship
  Then the ship keeps its screen position and the view keeps its scale
  And the wrap produces neither a pan across the arena nor a false speed spike

Scenario: Inward eligibility carries across a wrap
  Given Speed camera is On and an inward candidate has been eligible for 1.2 seconds
  When the simulation wraps the coasting ship and the candidate stays eligible
  Then the camera cuts 0.3 seconds after the wrap

Scenario: Select Speed camera during a run
  Given a paused run that does not use Speed camera
  When I turn Speed camera On in Options and resume
  Then the view starts from the scale and position it had
  And a closer level requires 1.5 seconds of fresh eligibility before a cut

Scenario: Load older settings
  Given stored settings contain a valid Invert controls choice and no speedCamera field
  When the game loads
  Then Speed camera is Off and the Invert controls choice is retained

Scenario: Recover from corrupted storage
  Given stored settings contain an invalid speedCamera value
  When the game loads
  Then schema validation supplies safe defaults with Speed camera Off
  And a flight can start normally

Scenario: Preserve ranked rules
  Given an eligible ranked Survival run with Playground Off
  When I enable Speed camera
  Then the run retains its scoring eligibility and simulation rules
  And the camera preference adds no field to score submission
```
