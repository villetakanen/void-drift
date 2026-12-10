---
generated:
  by: "claude-code/claude-fable-5-2"
  at: "2026-12-10T12:36:14Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-10T13:02:25Z"
---

# Target Camera

## Blueprint

### Context

In flight the pilot needs room ahead of the ship, a scale that matches its
speed and, in a fight, sight of a target. Target Camera frames the
ship within a view whose scale responds to speed: slow flight brings the view
closer; fast flight opens it. The ship rests behind the view centre, opposite
its direction of travel, so more of the view is ahead of it.

Target Camera also widens the view to keep one target in sight, so the pilot
sees it directly instead of reading its Combat HUD cue. The widest ordinary
view is `1×` in every system, so a target too distant for `1×` is left to its
cue. The star and other objects may leave the view. Only the player's ship is a
required framing subject, except in the entrance view at the start of a new
run, which shows the star and the ship together.

### Architecture

- `packages/core/src/lib/physics/Camera.ts` contains framing and the camera
  transform. Target Camera consumes ship position, world velocity, hull radius,
  elapsed simulation time, the fitting box, a radius, the CSS pixels per
  logical unit and an optional target point. On a new run it also takes the
  star's position and radius for the entrance view.
- The camera is handed the target as a point. It knows nothing about weapons,
  enemies or wrecks. With no target it zooms by speed alone.
- Choosing the target is a shared game rule that belongs in Core.
  `apps/web/src/components/FlightDeck.svelte` passes the chosen target to the
  camera and holds no selection logic.
- Interim rule, until the Core rule for choosing the target is specified: the
  target is the living enemy ship or intact wreck closest to the player's ship,
  or none. Fragments, energy cells and the Sun are not targets. The selector
  sits in Mode A beside `packages/mode-a/src/lib/targeting.ts`.
- The camera is handed a fitting box to fit things into, and a radius.
  [Game screen](../../game-screen/spec.md) says what they are in the game. The
  box is not necessarily square. Camera offsets and safe bounds use it in
  logical units; the view still fills the whole viewport.
- [Camera](../spec.md) states the invariants that hold for every camera.
- Target Camera changes presentation only. It is not a simulation setting,
  replay input, scoring field or Firestore field, and it changes neither ranked
  eligibility nor submission.

### Constraints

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
- The four levels and the speed demand points:

  | Level | CSS pixels per world unit | Speed demand reaches it at |
  | --- | --- | --- |
  | `8×` | 4 | Rest through 100 world units per second |
  | `4×` | 2 | 200 |
  | `2×` | 1 | 300 |
  | `1×` | 0.5 | 400 and above |

- The levels are the same on every screen; each is twice the one before. The
  amount of world shown at a level follows the size of the screen. The closest
  level is subject to hull containment.
- Speed demand is continuous, with geometric interpolation between the speed
  points. The low-speed band makes the `8×` cut eligible while small drift or
  gravity-driven motion remains, instead of requiring exact rest. The
  600-unit-per-second starting velocity is above the `1×` point and uses the
  widest demand. This is camera tuning, not a ship speed limit.
- Outward zoom follows speed demand with ease-in and ease-out: a new outward
  movement starts with zero scale-change rate, builds gently and slows as it
  settles. It responds on the first active step without an eligibility delay,
  stays monotonic toward a fixed demand and never overshoots. A change of
  demand may stop widening but cannot introduce continuous inward motion. The outward
  response uses simulation time and freezes while simulation is stopped.
- When speed demand permits a closer view, hold the current scale. The next
  candidate is the smallest inward level strictly above the current scale,
  including when outward zoom has left the camera between levels. A candidate
  is eligible only while its magnification is no greater than the continuous
  speed demand permits and it can contain the ship safely.
- The same candidate must remain eligible for 1.5 continuous seconds of active
  simulation time before one instantaneous inward cut. Reset the timer after
  each cut; reaching several eligible levels still requires a separate
  1.5-second wait per level. Hold between cuts, without inward interpolation or
  a final continuous creep towards the demand. If no closer level is eligible,
  hold.
- Increasing speed cancels pending inward eligibility time. Losing eligibility
  or changing candidate also resets it. Sustained constant speed may qualify
  for an inward cut; acceleration cannot inherit a timer from earlier braking.
  A demand for a wider view starts smooth outward zoom immediately.
- Each inward cut is a direct scale change, with no blackout, flash or fade.
  Adjust camera position simultaneously so the ship retains its screen position
  across the scale change; containment corrections take precedence if the
  larger hull needs more room.
- The mapping uses shared world-speed units across ships. Changing chassis or
  loadout does not independently change framing at the same position and
  velocity, except where hull containment requires it.

#### Target and zoom

- The target is in view when its point lies within the radius the camera is
  given, measured on screen from the view centre.
- The radius is measured from the view centre, not from the ship. A target behind a
  fast ship therefore needs a wider view than one the same distance ahead of it.
- While the target is out of view, the view widens until the target is in view
  or the view reaches `1×`. This widening is smooth and immediate, with the
  same easing as outward zoom for speed.
- After the entrance cut the view is never wider than `1×`, whatever the
  system's size; systems up to 4000 world units across are expected. A target
  too distant for `1×` stays out of view. The view stays at `1×` for as
  long as that target exists, even with the ship at rest.
- The target only ever widens the view. It starts no inward cut, and it neither
  starts, restarts nor shortens the inward timer.
- Inward cuts follow speed, with the candidate, eligibility and timer rules
  above. The camera takes a cut only if the target is still in view at the
  candidate level; otherwise the view holds. Eligibility time keeps running
  during the hold, so the cut happens as soon as the 1.5 seconds have passed and
  the target is in view at the candidate level.
- In the game the radius is the arrow circle's, so the target has an edge cue
  only while the view is still widening toward it or when `1×` cannot show it.
- The target moves only the scale. The view centre follows the ship alone.

#### Ship placement and motion

- The ship's own motion alone drives pan. Heading does not select a screen
  position, and camera motion never feeds back into the ship.
- The ship rests behind the view centre, opposite its direction of travel, so
  more of the view is ahead of it.
- The resting offset is `R / 4 × min(speed, 600) / 600`, where `R` is the radius
  the camera is given and speed is in world units per second. It is
  zero at rest, grows linearly and is a quarter of `R` at 600 units per second
  and above.
- The resting offset is a screen-space distance. It has the same length in
  every direction of travel and at every zoom level.
- The camera takes a moment to reach the resting position. Under thrust the
  ship first moves forward on screen; the camera then overtakes it and the ship
  settles behind the centre. Braking brings the ship back toward the centre. A
  reversal sends it across the view.
- The response to a change of travel direction is slow, so an orbiting ship
  reads as the view looking into the turn.
- At constant velocity, scale and screen placement settle without oscillation,
  with a moving ship at its resting position. A stopped ship settles at the
  exact centre. The camera does not rotate the world.
- The follow response uses simulation time and is frame-rate independent.
- Zoom changes anchor the ship's current screen position independently of
  ordinary pan.
- On every rendered flight frame, the ship's body stays wholly within a safe
  inset of the fitting box. The inset includes the projected hull bounds and
  positive clearance from the box's edges. Hull containment takes precedence over
  the resting offset, easing and the closest level: safety corrections move the
  view immediately, and framing widens when the hull needs more room. Effects
  such as exhaust are not part of this containment guarantee.

#### Lifecycle

- While paused, hidden or aspect-blocked, camera motion and inward eligibility
  freeze with simulation time. Resume continues any retained eligibility time.
- A new run, when the ship enters a star system, starts with the entrance view.
  Its first view shows the whole star and the whole ship within the safe bounds
  of the fitting box, centred between them, whatever the system's size and the
  box's size. Its scale is the wider of the speed demand and the closest scale that
  contains both bodies.
- When the entrance view is wider than `1×`, the camera holds it for 1.5
  seconds of active simulation time and then cuts to `1×`. Speed always permits
  `1×`, so neither speed, acceleration nor a distant target delays or prevents
  this cut; Pause freezes it. When the entrance view is already `1×` or closer,
  there is no entrance cut, and the ordinary rules apply from the start.
- The camera is told when a jump of the ship's position is a wrap. Across a
  wrap the ship keeps its screen position, the view keeps its scale and pending
  inward eligibility time carries across. The wrap is neither ship travel nor a
  burst of speed, and the camera never sweeps across the world to catch up with
  it.
- After a reset the ship starts at the resting position for its velocity, scale
  is set directly from speed demand and inward eligibility clears.
- A change of the fitting box recomputes placement from the new box, restores safe
  containment immediately and clears inward eligibility time. The existing
  aspect gate remains authoritative.
- When Target Camera takes over a view in progress, it starts from the current
  view with a fresh inward timer.
- All world passes use the same camera transform. World-fixed effects retain
  their positions and ages; the deck remains outside the transform. Background
  stars cover the full stage throughout outward zoom and inward cuts.

#### Tuning boundaries

Safe clearance, outward easing and how quickly the camera reaches the resting
position are implementation tuning choices with finite values and meaningful
units. They add no settings. The four levels, the speed demand points, 1.5
seconds of continuous eligibility per inward cut, the entrance view, the size
and saturation of the resting offset, the given radius as the test of a target
in view and the `1×` limit are contract.

## Contract

### Definition of Done

- TC1: The view widens smoothly from continuous speed demand and tightens only
  through the four levels. Each inward cut requires 1.5 continuous seconds of
  eligibility, advances one level and resets its timer. Acceleration cancels
  pending time; outward demand is never blocked by that timer.
- TC2: Speed demand allows 8× through 100 u/s, 4× through 200 u/s and 2× through
  300 u/s, reaching 1× at 400 u/s. The levels are 0.5, 1, 2 and 4 CSS pixels
  per world unit for 1×, 2×, 4× and 8× and do not depend on the stage's size.
- TC3: A target beyond the given radius from the view centre widens the view,
  starting on the first active step, until it lies within that radius or the
  view reaches 1×. In the game the result is the same with Combat HUD On and
  Off.
- TC4: A target that approaches, leaves or changes causes no inward cut and
  leaves the inward timer unchanged.
- TC5: An eligible inward cut waits while the target would be out of view at
  the candidate level, and happens once the target fits.
- TC6: After the entrance cut the view is never wider than 1×, with or without
  a target, in systems up to 4000 world units across. While a target is too
  distant for 1×, the view stays at 1×.
- TC7: The target point never changes the view centre.
- TC8: With no target, scale follows speed alone.
- TC9: With any constant velocity, including diagonal travel, the ship settles
  behind the view centre, opposite its direction of travel, at
  `R / 4 × min(speed, 600) / 600`: an eighth of `R` at 300 world units per
  second and a quarter of `R` at 600 and above, in every direction and at every
  zoom level. A stopped ship reaches the exact centre. Heading does not select
  pan.
- TC10: Constant velocity settles without oscillation. Equivalent elapsed
  simulation time gives equivalent camera response at different render rates.
- TC11: The ship body remains within the safe bounds of the fitting box during
  ordinary flight, reversals, wraps and resizes at supported aspects.
- TC12: Across a wrap the ship keeps its screen position, the view keeps its
  scale and inward eligibility carries across, without a sweep. A reset starts
  the ship at the resting position for its velocity, sets scale from speed
  demand and clears eligibility.
- TC13: Pause freezes camera motion and eligibility; a change of the fitting
  box clears eligibility.
- TC14: Inward cuts preserve the ship's screen position except for required
  containment corrections and introduce no blackout, flash, fade or inward
  easing.
- TC15: The first view of a new run contains the star and the ship on small and
  large stages. When that view is wider than 1×, it cuts to 1× after 1.5 seconds
  of active time, whatever the speed and the target do; otherwise no entrance
  cut occurs.
- TC16: The ZOOM readout shows only 1×, 2×, 4× or 8×. Outward motion retains each upper label until the next lower
  level is reached.
- TC17: The camera takes the target as a point and contains no rule for
  choosing it. The application shell contains no selection logic.
- TC18: Physics, inputs, replay outcome, scoring eligibility and submitted score
  data are independent of the camera in all flight modes.
- TC19: World and screen coordinates round-trip through outward zoom and inward
  cuts; effects stay world-anchored, background coverage is complete and deck
  geometry remains fixed.

### Regression guardrails

- Keyboard and iPad landscape touch controls remain connected to the game loop.
- Camera state never feeds into simulation state or random-number consumption.
- The fitting box remains a fitting boundary, not a rendering clip.
- Contact cues show by the flight contacts rules whatever the camera does.

### Scenarios

```gherkin
Scenario: Accelerate and coast
  Given a flight with no target and the ship at rest at the view centre
  When the ship accelerates to the right and then coasts at 600 u/s
  Then the view widens continuously to 1×
  And the ship first moves right of the view centre
  And the camera overtakes it and the ship settles left of the view centre
  And it rests a quarter of the arrow circle's radius from the view centre

Scenario: The resting offset grows with speed and saturates
  Given the ship coasts at 300 u/s
  And it rests an eighth of the arrow circle's radius behind the view centre
  When it accelerates to 900 u/s along the same line and settles
  Then it rests a quarter of the arrow circle's radius behind the view centre

Scenario: The resting offset is the same in every direction and at every zoom level
  Given the ship rests behind the view centre while travelling right at constant speed
  When it travels diagonally at the same speed, or the zoom level changes
  Then it settles the same distance from the view centre

Scenario: Brake to rest
  Given the ship is moving quickly, rests behind the view centre and has no target
  When its speed falls to zero
  Then the ship returns to the exact centre
  And the current scale holds for 1.5 seconds before cutting one level closer
  And each subsequent inward cut requires another 1.5 seconds
  And each cut preserves its screen position unless containment requires correction

Scenario: Reverse suddenly
  Given the ship is moving quickly and rests behind the view centre
  When its velocity reverses
  Then the ship travels across the view
  And it settles behind the view centre for its new direction of travel
  And the ship body remains within the safe active bounds on every frame

Scenario: Orbit the star
  Given the ship follows a steady circular orbit
  When its direction of travel turns through a full circle
  Then its position swings gradually around the view centre
  And the view shows more space on the side the ship is turning toward

Scenario: Aim while drifting
  Given the ship is drifting right
  When its heading changes without changing its velocity
  Then its zoom and its screen placement remain unchanged

Scenario: Brief slowdown followed by acceleration
  Given an inward candidate has been eligible for less than 1.5 seconds
  When the ship accelerates again
  Then the pending inward timer resets and no delayed inward cut occurs
  And any demand for a wider view starts smooth outward zoom immediately

Scenario: Outward zoom stops between inward levels
  Given the current scale is 1.6 times the 1× level after outward zoom
  And continuous speed demand permits 2× but not 4×
  And the target is in view at 2×
  When speed stays constant for 1.5 seconds
  Then the camera cuts directly to 2× and resets the timer
  And it holds at 2× without creeping inward

Scenario: Pause does not qualify an inward cut
  Given an inward candidate has been eligible for one second
  When I pause for ten seconds and resume
  Then another 0.5 seconds of continuous eligibility is required before the cut

Scenario: A target widens the view
  Given the ship at rest at 8× with no target
  When a target appears that is in view at 2× but not at 4×
  Then the view widens smoothly, starting on the first active step
  And the widening ends once the target lies inside the arrow circle
  And the target shows an edge cue only until then
  And the ship stays at the view centre throughout

Scenario: The view holds for a target that speed would cut past
  Given the ship at rest and the view at 2×
  And the target is in view at 2× but not at 4×
  When the ship stays at rest for ten seconds
  Then the view holds at 2×
  When the target comes close enough to be in view at 4×
  Then the camera cuts to 4× at once
  And the cut to 8× takes a further 1.5 seconds

Scenario: A target behind a fast ship
  Given the ship coasts at 600 u/s and rests behind the view centre
  And one target directly ahead and another the same distance directly behind
  When each in turn is the target
  Then the target behind needs a wider view than the target ahead

Scenario: A closer target replaces the target
  Given the view has widened to 2× for a distant target while the ship moves at 250 u/s
  When a target close enough for 8× replaces it
  Then the view holds at 2×
  And only speed permitting a closer level starts the inward timer

Scenario: A target beyond the widest view
  Given a system 4000 units across after the entrance cut
  When the target is too distant to be in view at 1×
  Then the view is never wider than 1×
  And a ship at rest stays at 1× and takes no inward cut while that target remains
  And with Combat HUD On the target keeps its edge cue

Scenario: Combat HUD is Off
  Given Combat HUD is Off
  When a target appears outside the arrow circle
  Then the view widens to the same scale as with Combat HUD On

Scenario: No target
  Given a flight with no target
  When the ship accelerates, coasts and brakes
  Then the scale follows speed alone

Scenario: The interim rule chooses the target
  Given a living enemy ship, a nearer intact wreck and a still nearer fragment
  Then the wreck is the target
  When the wreck breaks up
  Then the enemy ship is the target
  And fragments, energy cells and the Sun are never the target

Scenario: Enter a star system on a small screen
  Given the view that contains the star and the arriving ship is wider than 1×
  And the closest target is too distant to be in view at 1×
  When a new run starts
  Then the first view shows the whole star and the whole ship
  And ZOOM shows 1×
  When 1.5 seconds of active time pass, even while the ship accelerates
  Then the camera cuts to 1×, which is 0.5 CSS pixels per world unit

Scenario: Enter a star system on a large screen
  Given the 1× view already contains the star and the arriving ship
  When a new run starts
  Then the first view shows the whole star and the whole ship
  And there is no entrance cut

Scenario: Zoom labels hold until the next outward level
  Given the scale is the 8× level
  When outward zoom passes through 6×
  Then the left gutter still shows ZOOM 8× below Hull and Power
  When actual scale reaches 4×
  Then the readout shows 4× until actual scale reaches 2×
  And it then shows 2× until actual scale reaches 1×
  And it never shows a decimal value or rounds to the nearest level

Scenario: Wrap at high speed
  Given the ship crosses the arena edge at high speed
  When the simulation wraps the ship
  Then the ship keeps its screen position and the view keeps its scale
  And the wrap produces neither a pan across the arena nor a false speed spike
  And a target that is now out of view widens the view smoothly

Scenario: Inward eligibility carries across a wrap
  Given an inward candidate has been eligible for 1.2 seconds
  When the simulation wraps the coasting ship and the candidate stays eligible
  And the target is in view at the candidate level
  Then the camera cuts 0.3 seconds after the wrap

Scenario: Preserve ranked rules
  Given an eligible ranked Survival run with Playground Off
  When the flight uses Target Camera
  Then the run retains its scoring eligibility and simulation rules
  And the camera adds no field to score submission
```
