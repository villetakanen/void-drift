---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-14T07:22:02Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-14T07:27:13Z"
---

# Game Screen

## Context

Mode A gives desktop, laptop and landscape tablet players the same
self-contained flight screen and dependable controls. The scene fills the
screen behind the deck, while the camera frames the action in the open centre.

The [screen-space principle](../../../DESIGN.md#principles) calls for enough
room to enjoy flight, not just enough to render it. Visitors without that room
can still discover the game. Players who lose it can pick up where they left off.

## Blueprint

### Architecture

This contract governs Mode A screen geometry, layer placement, play-surface
interaction containment, and coverage and recovery in every mode, whether
launched from the title screen or the Hangar. Screen availability is transient
UI state, not a saved game or scoring field.

| Part | Responsibility |
| --- | --- |
| `@void-drift/mode-a` | Defines stage, gutter and active-area geometry. Its `FlightDeck` composes the screen and connects availability to the simulation loop, input and renderer. |
| [Render](../render/spec.md) | Defines the in-flight frame model. The screen draws through `packages/mode-a/src/lib/flight-frame.ts`, which defines the canvas passes and draw order. |
| [Web shell](../../web/spec.md) | Contains the document and mounts routes; it does not decide suitability or recovery. |
| [Flight suitability](../../core/flight-suitability/spec.md) | Defines the suitability criteria and limits for the pure assessment. |
| [Viewport notice](../../design-system/viewport-notice/spec.md) | The design system defines how Welcome and Interruption appear. |
| [Camera](../../core/camera/spec.md) | Frames the world and sets zoom within the active area. |
| [Controls](../controls/spec.md) | Maps commands, aggregates input, and defines thrust-pad appearance and arrangement within the side gutters. |
| [Dialogs](../dialogs/spec.md) | Defines modal behavior and focus management. |
| Deck instruments | Define their values and appearance; the screen places them. |
| [World HUD](../../../ARCHITECTURE.md#canonical-feature-names) | Each contributing feature defines its own HUD elements and draws them with the world. |
| [Game](../spec.md) | Determines ranked eligibility. |
| [Survival](../survival/spec.md) | Governs resources and endings, and calculates the score. |
| [Landing page](../landing-page/spec.md) | Defines the title composition and launch. |
| [Test flight](../test-flight/spec.md) | Defines Practice rules and the return to Hangar through Pause. |

#### References

- The [in-game controllers study](../../../../apps/web/src/content/lab/studies/in-game-controllers.mdx) supplies the CSS-pixel gutter model and the thrust-pad design that Controls places in the side gutters.
- [ASDLC Living Specs](https://asdlc.io/practices/living-specs/) and [The Spec](https://asdlc.io/patterns/the-spec/) guide the separation of durable screen behavior from implementation tasks and independently evolving features.

### Constraints

#### Stage, gutters and active area

Every flight mode fills the browser viewport and respects device safe areas.
The deck is the only game chrome: no header, footer, page navigation or page
scrolling. Play works within ordinary browser chrome; fullscreen is optional.

| Region | Geometry | Role |
| --- | --- | --- |
| **Stage** | Fills any suitable safe viewport, including ultra-wide. Logical height is 1080; logical width follows the viewport ratio. | The scene renders across the whole stage, behind every gutter. |
| **Gutters** | Fixed at 180 CSS px on each side and 48 CSS px at the top and bottom, at every stage size. | Hold deck controls and information rows. |
| **Active area** | The centred rectangle inside the gutters: safe viewport width minus 360 CSS px and height minus 96 CSS px. The screen exposes it in CSS pixels and logical units. | The screen gives this rectangle to the camera as its fitting box, not as a rendering clip. |

The [flight contact overlay](../render/flight-contacts/spec.md) uses the active
CSS rectangle and sits between the field and deck. In flight, the screen gives
the camera the radius of the contact arrow circle whether Combat HUD is On or Off.

Pixel density changes sharpness, not geometry. Geometry changes leave physics
and ranking unchanged and do not change launch behavior within suitable space.
The [Lab](../../lab/spec.md) has its own viewport constraints.

#### Flight deck placement and readouts

At every suitable height, the side gutters fit their instruments, flaps and
full-height pads without overlap. No part of the deck covers the active area.
Every mode uses the [paired deck flaps](../../design-system/inputs/spec.md#deck-flaps).

| Position | Deck contents |
| --- | --- |
| Top of left side gutter | Hull and Power, followed in flight by passive ZOOM. |
| Top of right side gutter | Survival time with the running [Survival score](../survival/spec.md) below. With [Playground](../playground/spec.md) On, the scoring-off notice replaces the score. |
| Just above the pads | Pause on the left; Weapons on the right. |
| Bottom of each side gutter | Thrust pads, the only touch targets that register thrust. |
| Top and bottom gutters | Information such as key hints, version and logo. The bottom also holds the mode label, mode status lines and engine feedback. |

The bottom status reads `G CLASS / SHARED CHALLENGE` for a ranked run,
`GOD MODE` for Practice, and `UNRANKED` for any other run. The [game contract](../spec.md)
defines which runs are ranked.

`POWER` shows absolute ship energy rounded to a whole number with a `%` suffix,
so 300 energy reads `300%`. The bar instead shows the fraction of fitted capacity.

ZOOM follows the deck's visibility rules and works in flight with either camera
selected in [Options](../options/spec.md).
[Target Camera](../camera/target-camera/spec.md) shows actual magnification rounded
to the nearest tenth, including below 1×.
[Speed camera](../camera/speed-camera/spec.md) shows 1×, 2×, 4× or 8×. It keeps
the upper label while widening until it reaches the next level, and reads 1×
during its below-1× entrance.

#### Weapons flap states

In flight, the Weapons flap shows the simulation's Auto or Off choice. When
operable, it shows the Shift cue and accepts the
[weapons command](../controls/spec.md#automatic-weapons-command). During the
arrival countdown it shows Auto without a focus stop, cue or action.

A [weapon energy emergency](../parts/spec.md#weapon-operation) takes priority.
The flap shows only the `EMERGENCY / LOW ENERGY` alert, without a choice, cue
or action. When the emergency ends, it shows the current choice again, with
the Shift cue only if operable.

#### Play-surface interaction

Active flight exposes gameplay controls and Pause, and keyboard focus reaches
only visible controls. The left flap opens the same Paused dialog as Escape.
Links to other pages and return or abort actions live in the paused or
completed-run UI. Pause contains only actions and navigation, never settings
controls. Its Settings action opens the separate Options page, which alone
controls Speed camera.

Touch targets are at least 44 CSS px and use CSS-pixel layout, never a scaled
DOM scene. Touching, holding or dragging the live play surface or its controls
operates the game without selecting text, opening a text or image callout,
dragging page content, scrolling or zooming the page. That containment stops
at the play surface: editable dialog fields keep normal text entry and selection.

Independent simultaneous touches work, including two-thumb pad input on iPad
Safari. Keyboard and simultaneous touch drive the same simulation. Release,
cancellation, lost pointer capture and loss of focus clear held commands.

#### Coverage and recovery

Use the shared assessment at entry, on launch (including Retry), and whenever
safe layout space changes. Suitable arrivals open their intended screen normally.
The rules keep discovery routes available without prescribing their layout at
small sizes.

| Context | Insufficient space | Recovery or onward navigation |
| --- | --- | --- |
| Title, Hangar, Settings on entry | Welcome. Keep any [shared Hangar fitting](../hangar/spec.md#build-links) and the existing [Settings return context](../options/spec.md#constraints) through Welcome. | Open the intended screen when space is suitable. |
| Title already open | Interruption. | Restore Title in place. |
| Hangar already open | Interruption. | Restore Hangar in place with the shared fitting and workbench state intact. |
| Settings already open | Interruption. | Restore Settings in place with its existing [Options return context](../options/spec.md#constraints) intact. |
| Field Guide, Lexicon, Credits, Top Scores | Routes stay available, including through direct links and after resizing. | No interruption. Home leads to Welcome if space is still insufficient. |
| Launch request | Start no new flight. Keep launch errors and return actions accessible. | Reassess on launch. An unavailable flight is not paused. |
| Launch transition, countdown or live flight | Interruption suspends the run immediately. | Preserve the same run and require deliberate Resume. |
| Already paused | Interruption takes precedence over Pause, including Resume. | Restore Pause without resuming. |
| [Completed run](../game-over/spec.md) | Keep the result visible and usable, with initials, lookup, pending save and submission retry intact. | A confirmed new save opens Top Scores while this result is current. Flight Retry requires suitable space. Return goes to the launch source, with Welcome there if needed. |

Welcome offers Field Guide (`/field-guide`), Top Scores (`/leaderboard`) and
Credits (`/field-guide/credits`). Interruption gives recovery guidance for the
loss of fit and the actual pause state, without discovery destinations. When
Interruption takes precedence, it hides the live deck and keeps covered controls
unavailable to keyboard, touch and assistive technology. Follow [Dialogs](../dialogs/spec.md) for
modal isolation and focus handoffs. Run complete keeps its dialog focus behavior
and normal initials editing.

Pausing, losing suitability during a run or going into the background clears
held input before the next simulation step. Backgrounding suspends a run even
if the space stays suitable. While paused, blocked or hidden, the launch
transition, countdown, simulation, resources, score time and simulation-driven
effects stay frozen. Resizing preserves the seed, world state, resources and
elapsed run time. Repeated loss and restoration do not replace the run or reset
non-flight state.

After losing suitability or going into the background, the run stays paused
once the space is suitable and the page is in the foreground. The player must
activate Resume or explicitly press Escape in Pause. Neither action resumes a
run while blocked or hidden. Flight resumes from the held point without
applying elapsed wall-clock time or replaying stale input.

Abort and completed-run Return lead to the original launch source, including
after Retry. Returning to Title or Hangar does not require a page reload.

## Scenarios

```gherkin
Feature: Game Screen

  Scenario: Resize without changing the run
    Given a paused run in a 1920 by 1080 safe viewport
    When the safe viewport changes to 1024 by 768
    Then the stage fills the viewport at 4:3
    And each side gutter stays 180 CSS px and each top and bottom gutter 48 CSS px
    And the active area is the viewport less 360 by 96 CSS px
    And run state remains unchanged

  Scenario: Ultra-wide fills the screen
    Given a 2560 by 1080 safe viewport
    When a run starts
    Then the stage fills the viewport without side bars
    And the active area widens with the viewport while the gutters keep their width

  Scenario: Deck at the design floor
    Given a suitable safe viewport 640 CSS px high
    When a run starts
    Then each side gutter shows its instruments, flap and full-height pads
    And none of them overlap one another or the active area
    And the mode label sits in the bottom gutter

  Scenario: Power number is independent of capacity
    Given the ship holds 300 energy out of 300 capacity and POWER reads 300% with a full bar
    When I fly a ship with 400 capacity holding 300 energy
    Then POWER still reads 300% and the bar is three quarters full

  Scenario: Weapons become operable at GO
    Given a ranked Survival arrival countdown with enough power
    When I inspect the Weapons flap during the count
    Then it shows Auto without a Shift cue or focus stop
    When GO starts flight
    Then Weapons shows Auto with the Shift cue and accepts keyboard focus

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

  Scenario: Pause before leaving
    Given Survival is running from the title screen with only gameplay controls and Pause available
    When the player pauses and chooses Abort
    Then the title screen returns without reloading the page

  Scenario Outline: First arrival on either side of a suitability boundary
    Given the safe viewport is on the failing side of the shared <boundary> boundary
    When the visitor directly opens Title, Hangar or Settings
    Then Welcome offers Field Guide, Top Scores and Credits without claiming flight is paused
    When the viewport moves to the passing side of that boundary and meets the other limits
    Then the intended screen opens without launching a run

    Examples:
      | boundary |
      | width    |
      | height   |
      | aspect   |

  Scenario: Explore from a landscape phone
    Given a visitor arrives on an unsuitable landscape phone and sees Welcome
    When they use a discovery link or open Field Guide, Lexicon, Credits or Top Scores directly
    Then the destination stays open without a viewport notice through resize and rotation
    When they choose Home while space is still insufficient
    Then Welcome opens

  Scenario: Restore the Hangar workbench after a split-screen resize
    Given the player has changed a fitting, selected a slot and opened View in the Hangar
    When the split-screen pane loses suitability
    Then Interruption offers recovery without discovery links or a claim that flight is paused
    When the pane becomes suitable again
    Then the Hangar returns in place with the same fitting and View mode
    When the player switches back to Plan
    Then the same slot is selected

  Scenario: Preserve Settings return context through resize
    Given Settings is open with the Hangar return context
    When the pane loses, restores and loses suitability again
    Then Interruption offers recovery without discovery links or a claim that flight is paused
    When the pane becomes suitable again
    Then Settings returns in place with Return to Hangar still targeting /hangar

  Scenario: Insufficient space at launch does not create a paused run
    Given a launch is requested as the safe viewport becomes unsuitable
    When the game reassesses the launch
    Then no run starts and no notice says flight is paused
    And any launch error and its return action remain accessible

  Scenario Outline: Keep the same run through repeated loss of fit
    Given a <mode> run from <source> is in <phase> in a suitable viewport
    When the safe viewport crosses a width, height or aspect boundary into unsuitability with keyboard or touch input held
    Then Interruption hides the deck, clears held input before another step and freezes the run
    And keyboard and touch cannot reach the covered controls
    When suitability returns, is lost again and returns in the foreground
    Then the same run is still paused until the player activates Resume by keyboard or touch
    And play continues from the held point without time catch-up or stale input
    When the player pauses and chooses Abort
    Then the original <source> opens

    Examples:
      | source | mode      | phase                   |
      | Title  | Survival  | the launch transition   |
      | Hangar | Survival  | the arrival countdown   |
      | Hangar | Practice  | immediate flight        |
      | Hangar | Derelicts | live flight             |
      | Hangar | Gauntlet  | the encounter countdown |

  Scenario: Rotate an already paused tablet
    Given the player has paused a landscape tablet run
    When they rotate to an unsuitable portrait viewport
    Then Interruption takes precedence and Resume cannot be activated
    When they rotate back to a suitable viewport
    Then Pause returns with the same run still paused

  Scenario: Background during arrival without losing suitability
    Given a run is in its arrival countdown in a suitable viewport
    When the page becomes hidden without a change in suitability
    Then the countdown and world freeze
    When the page returns to the foreground
    Then the same run remains paused
    When the player activates Resume
    Then the countdown continues from its held position

  Scenario: Regain suitable space while still in the background
    Given a run is in its arrival countdown
    When the page becomes hidden and the viewport becomes unsuitable
    Then the countdown and world remain frozen
    When suitability returns while the page is still hidden
    Then the run stays frozen and cannot resume
    When the page returns to the foreground and the player activates Resume
    Then the countdown continues from its held position

  Scenario: Resize during a ranked save
    Given a current ranked result with its best lookup in progress
    When the viewport becomes unsuitable
    Then the result remains usable and the lookup continues
    When the lookup offers a save and the player types initials during repeated viewport changes
    Then the initials remain editable and retain their value
    When the player submits and the viewport changes again while the save is pending
    Then the same submission stays pending without a duplicate save
    When the save fails
    Then the initials and submission retry remain available
    When a submission retry confirms a new save while this result is still current
    Then Top Scores opens even when space is insufficient

  Scenario: Return from an unsuitable completed-run screen
    Given a completed run from Hangar in an unsuitable viewport
    When the player attempts to start Flight Retry
    Then no new run starts and the completed result remains available
    When the player uses the launch-source action
    Then Welcome opens for Hangar, which returns when space is suitable
```
