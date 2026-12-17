---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-14T07:09:59Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-14T07:33:34Z"
---

# Target Camera

## Context

A pilot needs room ahead while travelling and a closer view when pacing an enemy or turning around a wreck. Contacts can change quickly. Gentle tightening gives the pilot time to read relative motion. A fast flyby can leave the frame and pass to the HUD arrow.

## Blueprint

Target Camera is the default flight camera. It follows the ship and may frame one contact. The [camera](../../../core/camera/spec.md) owns world transforms and simulation independence. The [game screen](../../game-screen/spec.md) supplies the fitting box and HUD arrow radius, R, in logical screen units. HUD visibility affects only the cues.

### Choosing and following a contact

Mode A selects the nearest living enemy ship or intact wreck by centre distance from the player. Fragments, energy cells and the star are excluded. FlightDeck passes the selected point to Core, which measures its projected distance from the view centre using the ship's anchored position and safe hull bounds.

A point inside R is acquired. A new, steady or closing contact can also be acquired strictly inside 1.125 R. Beyond pickup range a new contact has no framing influence. Once acquired, a receding point outside R is released after half a continuous simulation second. Returning inside R or ceasing to recede clears the release timer. An enabled HUD can show an arrow as soon as the contact is outside R, including during release.

### Placement and scale

Travel direction places the ship behind the view centre. Its resting displacement is R/3 multiplied by the lesser of speed/600 and one, in every direction and at every scale. The pan eases through acceleration, braking, reversals and turns. A framed contact can add up to R/8 of eased displacement toward the contact to the camera's look-ahead. Without a contact the stopped ship settles at the centre.

Ordinary zoom ranges continuously from 1× to 8×. At 1× a world unit spans 0.5 CSS pixels. With no acquired contact, world speeds of 100 or less, 200, 300 and 400 or more demand 8×, 4×, 2× and 1× respectively. Intermediate speeds interpolate geometrically. Heading, chassis and thrust input do not directly select scale.

For a steady or closing encounter, allow more magnification than speed alone permits. Fit the centre separation plus half a second of forward travel into 85% of R. As separation grows, fade this extra magnification from full at 12 world units per second of separation to zero at 60. The projected contact constrains tightening to a scale that keeps it inside R when possible. A flyby may outrun the camera.

Widening eases toward demand at up to one octave per second. Tightening builds speed gently over about 0.9 seconds, travels at up to 0.22 octave per second and brakes near demand. Both track changing demand continuously in simulation time and can settle between any two magnifications. The HUD rounds actual magnification to the nearest tenth, including during entrance.

### Flight lifecycle

The first view fits the entire ship and star inside the safe fitting box. Below 1×, double magnification each active second until reaching 1×, regardless of speed or contact. Continue directly into ordinary framing whenever the hull fits. A reset without an entrance starts at speed demand and resting placement. Switching into Target Camera during flight inherits the current view.

Scale changes anchor the ship on screen independently of follow pan. Keep the whole hull inside the fitting box with positive clearance, including during reversals and resizes. Containment can correct pan or widen below 1×. A CSS scale change preserves apparent magnification where containment permits. A wrap preserves screen position and scale on that step and rebases travel. Camera motion freezes while flight is paused, hidden or [interrupted by loss of flight suitability](../../game-screen/spec.md#coverage-and-recovery).

All world passes and effects share the camera transform and the starfield covers the stage. The deck and keyboard and touch controls retain their screen geometry. Framing leaves physics, replay, ranking and score submission independent of camera choice.

## Scenarios

```gherkin
Feature: Target Camera

  Scenario: Approach the arrow circle
    Given a wreck is the nearest eligible contact and lies 1.15 radii from the view centre
    When it closes to 1.10 radii
    Then framing begins while the enabled HUD can still show its arrow

  Scenario: Turn around a wreck and depart
    Given a nearby wreck is framed through a moderate turn
    When the ship makes a fast pass and the wreck recedes outside the circle for half a second
    Then the camera releases the wreck and follows the ship with room ahead
    And the HUD arrow can guide the pilot back

  Scenario: Pace a moving enemy
    Given a ship travelling at 480 world units per second beside an enemy 45 units away and R is 400
    When the pair maintain their separation in an unobstructed view at one CSS pixel per logical unit
    Then zoom gradually settles near 2.39× and the readout shows 2.4×
    And closing the gap smoothly brings the view closer

  Scenario: Brake in open space
    Given a ship at 1× with no acquired contact
    When it brakes to rest and stays there
    Then scale passes continuously through 2× and 4× on its way to 8×
    And the ship settles at the centre

  Scenario: Cruise at full resting offset
    Given open space and a ship coasting at 300 world units per second
    When it accelerates to 600 along the same line and settles
    Then its resting displacement behind centre grows from one sixth to one third of R

  Scenario: Arrive below ordinary scale
    Given an entrance at 0.25× that contains the whole ship and star
    When two seconds of active flight pass
    Then zoom passes through 0.5× after one second and reaches 1× after two
    And ship speed and a remote contact do not delay the approach

  Scenario: Pause during a change of scale
    Given an active encounter and zoom moving toward its demand
    When the pilot pauses and later resumes
    Then ship position and magnification hold throughout the pause
    And framing resumes from the held view

  Scenario: Cross the arena boundary
    Given a coasting ship and a changing view
    When the ship wraps
    Then its screen position and magnification hold on the wrap step
    And subsequent pan follows travel from the new position

  Scenario: Resize while the hull needs clearance
    Given a fitting box too small to contain the hull at 1×
    When the box grows enough to contain it
    Then the hull remains inside the safe area and zoom returns smoothly toward 1×

  Scenario: Replace a destroyed wreck
    Given an intact wreck closer than a living enemy and a fragment closer than either
    When the wreck breaks up
    Then the living enemy becomes the selected point
    And the usual pickup and framing rules apply to it
```
