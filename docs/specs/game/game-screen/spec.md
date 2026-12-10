---
generated:
  by: "claude-code/claude-fable-5-2"
  at: "2026-12-10T12:36:14Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-10T13:02:25Z"
---

# Game Screen

## Blueprint

### Context

Flight in every mode (Survival, Practice, Derelicts and Gauntlet) occupies the same
self-contained game screen. Desktop and iPad landscape players receive a play area that uses their whole screen, dependable controls
and a deliberate way to pause and leave. Browser dimensions affect presentation,
never the run.

### Architecture

- `apps/web/src/components/FlightDeck.svelte` composes the screen and connects its
  availability to the simulation loop, input and renderer.
- `apps/web/src/lib/game-screen.ts` defines the stage, gutter and active-area
  geometry.
- `packages/mode-a/src/lib/flight-frame.ts` defines the in-flight frame's
  canvas passes and their draw order; the screen draws the frame through it.
  [Render](../render/spec.md) owns that model.
- `apps/web/src/pages/index.astro`, `apps/web/src/layouts/Layout.astro` and
  `apps/web/src/styles/flight.css` provide viewport containment.
- The [flight contact overlay](../render/flight-contacts/spec.md) uses the active CSS rectangle and sits between the field and deck.
- This contract owns screen geometry, layer placement, browser interaction
  containment, the aspect gate and access to navigation during flight, in every
  mode and from either launch source (title screen or Hangar).
- [Game](../spec.md) owns ranked eligibility;
  [Survival](../survival/spec.md) owns resources, endings and score calculation;
  [camera](../camera/spec.md) owns world framing and zoom within the active area;
  [controls](../controls/spec.md) owns command mappings, input aggregation and
  the appearance and arrangement of the thrust pads within the side gutters;
  [dialogs](../dialogs/spec.md) owns modal behavior and focus management.
  The deck's instruments own their values and appearance; this screen places
  them. The [world HUD](../../../ARCHITECTURE.md#canonical-feature-names) is drawn
  with the world and belongs to the features that draw it.
- [Landing page](../landing-page/spec.md) owns the title composition and launch;
  [Test flight](../test-flight/spec.md) owns Practice rules and its return to
  the Hangar through Pause.
- Screen availability is transient UI state, not a saved game or scoring field.

#### References

- [In-game controllers study](../../../../apps/web/src/content/lab/studies/in-game-controllers.mdx)
  supplies the CSS-pixel gutter model and the thrust-pad design that the
  controls contract places in the side gutters.
- [ASDLC Living Specs](https://asdlc.io/practices/living-specs/) and
  [The Spec](https://asdlc.io/patterns/the-spec/) guide the separation of durable
  screen behavior from implementation tasks and independently evolving features.

### Constraints

- The stage fills the safe viewport at any aspect ratio of 4:3 or wider,
  ultra-wide included. Its logical height is 1080; its logical width follows the
  viewport ratio. Device pixel density affects sharpness, not geometry.
- Gutters are fixed in CSS pixels: 180 at each side and 48 at top and bottom,
  at every stage size. The active area is the centred rectangle inside them:
  the safe viewport less 360 CSS px in width and 96 CSS px in height. The screen
  exposes the active area in both CSS pixels and logical units.
- The rendered scene fills the whole stage, behind every gutter. The active area
  is the camera-fitting boundary, not a rendering clip. The screen hands the
  camera the active area as its fitting box. In flight it also hands the camera
  the radius of the [flight contacts](../render/flight-contacts/spec.md) arrow
  circle, with Combat HUD On or Off.
- The side gutters hold the thrust pads; thrust touches register only on those
  pads, at the bottom of each side gutter. At the top, the left gutter holds the
  hull and power instruments and the right gutter the survival time with the
  running [Survival score](../survival/spec.md) below it. With
  [Playground](../experimental/spec.md) On, the scoring-off notice takes
  the score's place. In flight, with either camera that
  [Options](../options/spec.md) selects, the left gutter shows a passive ZOOM
  readout below Hull and Power. It follows the deck's visibility rules. Values are
  `1×`, `2×`, `4×` or `8×`: outward zoom holds `8×` until actual `4×`, then
  `4×` until actual `2×`, then `2×` until actual `1×`. Exact levels show their
  own label; no decimal values or nearest-level rounding appear. The entrance
  view at the start of a run, which is wider than `1×`, shows `1×`. The camera
  contract owns the scale and label calculation.
- The deck's `POWER` number shows the ship's absolute energy rounded to a
  whole number with a `%` suffix, so 300 energy reads `300%`. The power bar
  shows the fraction of the fitted capacity instead.
- At a safe viewport height of 700 CSS px and above, the side gutters hold
  their instruments, flaps and full-height pads without overlap.
- Every mode uses the [paired deck flaps](../../design-system/inputs/spec.md#deck-flaps)
  just above the pads: Pause on the left and Weapons on the right. Activating
  Pause opens the Paused dialog as Escape does.
- In flight, the right flap shows the simulation's Auto or Off choice. When
  the [controls contract](../controls/spec.md#automatic-weapons-command) leaves
  the choice fixed at Auto, the flap is a passive readout with no focus stop,
  Shift cue or response to activation. A [weapon energy emergency](../parts/spec.md#weapon-operation)
  takes priority: the flap shows only `EMERGENCY / LOW ENERGY` as an alert,
  without a choice, cue or action. When the emergency ends, the flap again
  shows the current choice, with the Shift cue only if operable.
- The top and bottom gutters hold information, such as key hints, the version
  and the logo. The bottom gutter holds the mode label and the mode's status
  lines: `G CLASS / SHARED CHALLENGE` for a ranked run, `GOD MODE` for
  Practice, `UNRANKED` for any other run (which runs are ranked follows the
  [game contract](../spec.md)), and engine feedback. Deck controls and info rows stay in the gutters.
- Every flight mode fills the browser viewport with no header, footer, page
  navigation or page scrolling; the deck is the only
  chrome. Play works within ordinary browser chrome, with browser fullscreen
  optional, and respects device safe areas.
- Touch targets keep at least 44 CSS pixels and are laid out in CSS pixels,
  never by scaling a whole DOM scene.
- During active flight, the screen exposes gameplay controls and Pause.
  Links to other pages and return/abort actions live in paused or completed-run
  UI. Pause contains actions and navigation only, never settings controls;
  its Settings action navigates to the separate Options page. Speed camera is
  controlled exclusively there. Keyboard focus reaches only visible controls
  during play.
- Touching, holding or dragging the live play surface and its controls operates
  the game without selecting text, invoking a text/image callout, dragging page
  content, scrolling or triggering page zoom. Containment is scoped to play;
  editable dialog fields keep normal text entry and selection.
- Independent simultaneous touches work, and release, cancellation, lost pointer
  capture and loss of focus clear held commands. Pausing or blocking the screen
  clears input before another simulation step runs.
- A viewport narrower than 4:3 blocks flight and shows a rotate-to-continue
  message, on initial entry, on resize or rotation, and during the arrival
  countdown.
- While blocked, paused or hidden, simulation time, resources, score time,
  countdown and simulation-driven effects stay frozen. Returning to a 4:3 or
  wider viewport, or to the foreground, needs a deliberate Resume for an
  interrupted run; the run is preserved with no elapsed wall-clock time or stale
  held input replayed.
- The aspect gate takes precedence over Resume. A blocked screen shows no live
  flight controls beneath its overlay.

## Contract

### Definition of Done

- Every flight mode fills the viewport without a header, footer or document
  overflow.
- At 4:3 and every wider ratio, ultra-wide included, the stage fills the
  safe viewport with a logical height of 1080 and a logical width that follows
  the viewport ratio.
- Side gutters are 180 CSS px and top and bottom gutters 48 CSS px at every
  stage size; the active area is the safe viewport less 360 × 96 CSS px, exposed
  in CSS pixels and logical units, centred, and independent of the rendering
  bounds.
- A viewport narrower than 4:3 blocks flight and countdown, clears input,
  and shows the rotate-to-continue message before further simulation advancement.
- Active play exposes no focusable page navigation; Pause and completed-run
  actions provide deliberate exits, preserving the correct launch-source return.
- Two-thumb pad input works without selection, callouts or document
  gestures on iPad Safari; cancellation and lost capture leave no stuck thrust.
- Each side gutter holds its thrust pads at the bottom, its flap
  just above them (Pause left, Weapons right) and its instruments at the top
  (hull and power left, time and score right); the bottom gutter holds the mode label and
  status lines; no deck part covers the active area.
- At a safe viewport height of 700 CSS px and above, each side gutter's
  instruments, flap and full-height pads do not overlap.
- Operable flaps keep touch targets of at least 44 CSS px. Passive Weapons
  states are status, not focus stops.
- The mode label reads `G CLASS / SHARED CHALLENGE` for a ranked run,
  `GOD MODE` for Practice and `UNRANKED` for any other run.
- Restoring a 4:3 or wider viewport, or the foreground, preserves the run and
  requires Resume, without a time jump or stale thrust.
- Pause and game-over dialogs retain keyboard focus behavior and editable
  initials; gameplay gesture containment does not interfere with those fields.

### Regression guardrails

- Resizing preserves the seed, world state, resources and elapsed run time.
- Keyboard and simultaneous touch remain real inputs to the same simulation.
- Screen geometry changes leave physics, ranking and launch behavior unchanged.
  The camera consumes the active area; subject selection, zoom levels and
  framing policy stay in the camera contract.
- Lab studies remain developer surfaces with their own 1280 px minimum; it does
  not constrain the production screen.

### Scenarios

```gherkin
Scenario: Pause before leaving
  Given Survival is running from the title screen
  Then only gameplay controls and Pause are available on the screen
  When the player pauses and chooses Abort
  Then the title screen returns without reloading the page

Scenario: Resize without changing the run
  Given a paused run in a 1920 by 1080 viewport
  When the viewport changes to 1024 by 768
  Then the stage fills the viewport at 4:3
  And each side gutter stays 180 CSS px and each top and bottom gutter 48 CSS px
  And the active area is the viewport less 360 by 96 CSS px
  And run state remains unchanged

Scenario: Ultra-wide fills the screen
  Given a 2560 by 1080 viewport
  When a run starts
  Then the stage fills the viewport without side bars
  And the active area widens with the viewport while the gutters keep their width

Scenario: Deck at the design floor
  Given a 1280 by 700 viewport
  When a run starts
  Then each side gutter shows its instruments, flap and full-height pads
  And none of them overlap one another or the active area
  And the mode label sits in the bottom gutter

Scenario: Passive Auto is visibly distinct from the weapons toggle
  Given a Survival run or locked arena entry with enough power
  When I inspect or tab through the deck
  Then the paired flaps show Pause and Weapons Auto
  And Weapons has no Shift cue, action affordance or focus stop

Scenario: Power number is independent of capacity
  Given the ship holds 300 energy out of 300 capacity
  Then POWER reads 300% and the bar is full
  When I fly a ship with 400 capacity holding 300 energy
  Then POWER still reads 300% and the bar is three quarters full

Scenario: Only the alert shows during emergency
  Given an operable Weapons flap showing Auto or Off and the Shift cue
  When a weapon energy emergency begins
  Then the flap shows only EMERGENCY / LOW ENERGY and is not operable
  When its energy emergency ends
  Then the previous choice and Shift cue return

Scenario: Pause opens the same dialog as Escape
  Given a run in active flight
  When I activate the left flap
  Then the Paused dialog opens and the deck is hidden

Scenario: Narrow while thrusting
  Given a landscape iPad run with both engines held
  When the viewport becomes narrower than 4:3
  Then the run freezes and both held commands clear
  And a rotate-to-continue message covers the play surface
  When a 4:3 or wider viewport is restored
  Then the same run remains paused until Resume
  And resuming requires fresh engine input

Scenario: Background during arrival
  Given a run is in its arrival countdown
  When the page becomes hidden
  Then the countdown and world remain frozen
  When the page becomes visible at 4:3 or wider and the player resumes
  Then the countdown continues from its held position
```
