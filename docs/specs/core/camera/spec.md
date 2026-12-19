---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-17T12:16:20Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-17T12:24:54Z"
---

# Camera

## Context

The follow camera keeps the ship and star readable together in the part of the
screen clear of controls and instruments. It changes zoom in discrete steps so
the view stays calm. What the camera shows never changes the run.

## Blueprint

- Core's `Camera.ts` provides framing, zoom, smoothing and the world-to-screen
  transform. This spec defines follow framing and the shared transform and
  rendering invariants. [Speed camera](../../game/camera/speed-camera/spec.md)
  and [Target Camera](../../game/camera/target-camera/spec.md) define alternative
  framing and zoom behavior.
- The caller supplies the fitting box in logical units. Mode A's `FlightDeck`
  supplies the [active area](../../game/game-screen/spec.md), frames the camera
  each simulation step and passes the system's [warp radius](../world/systems/spec.md#placement-geometry)
  unchanged from the [selected profile](../../game/world/spec.md). The camera
  does not select or rescale the world profile.
- Core's `Renderer.ts` applies the camera transform to world drawing, including
  the stock starfield. The game deck is a DOM layer outside that transform.
  Framing reads simulation state and writes none; stage size and zoom cannot
  change replays, seeds, physics or scoring.
- `FlightSettingsSchema.camera` validates the follow camera's zoom step count,
  padding and smoothing. Step count is an integer from 4 to 11; saved settings
  without a count use five.
- Both the stock starfield and [distant flight sky](../../game/render/flight-sky/spec.md)
  cover the stage at every zoom and width. The distant sky defines its own
  camera-relative travel and apparent scale; local framing is the same for both.

## Scenarios

```gherkin
Feature: Camera

  Rule: Follow framing fits the ship and star without clipping the rendered stage

    Scenario Outline: Keep the subjects in the fitting box
      Given a <stage> stage and a ship and star that fit at a permitted zoom level
      When the follow camera frames the ship and star
      Then ship and star fit with padding inside the centered fitting box
      And the camera and viewport centers coincide at the ship–star midpoint once the pan settles
      And stars and world objects still render outside the fitting box to the viewport edges

      Examples:
        | stage      |
        | 4:3        |
        | 16:9       |
        | ultra-wide |

    Scenario: Wider stages show more at the same zoom
      Given the same run on a 16:9 and an ultra-wide stage of equal height
      When the camera frames the ship and star at the same level
      Then the ultra-wide view shows more of the arena across, including in scored runs

    Scenario: Follow a moving midpoint
      Given the follow camera is tracking the ship and star
      When their midpoint moves without a zoom change or wrap
      Then the camera pans smoothly toward it independently of the frame rate

    Scenario: Reset on wrap
      Given the simulation wraps the ship to the opposite side of the arena
      When the follow camera receives the wrap signal
      Then it reframes immediately instead of panning across the arena

  Rule: Follow zoom uses a discrete ladder from the padded arena diameter to 1.6×

    Scenario: Size the widest level from the arena diameter
      Given a 4:3 stage and a caller-supplied system radius
      When the camera computes the zoom levels
      Then the widest level fits the supplied diameter plus padding across the shorter side of the fitting box
      And the whole arena fits with padding when the view is centred on the star
      And at a displaced ship–star midpoint, framing still fits the ship and star with padding but need not show both opposite arena edges
      And the configured number of levels are geometrically spaced up to 1.6×

    Scenario: Change framing across a zoom threshold
      Given the follow camera is framing the ship and star
      When their separation changes
      Then framing uses the closest level that fits both with padding, requiring 8% spare room to zoom in
      And a change of level snaps immediately in either direction and recenters
      And world-space trails and effects retain their positions and age across the change

  Rule: Camera transforms preserve world coordinates

    Scenario: Transform in both directions
      Given a world point and any permitted zoom level
      When the camera maps it to the screen and back
      Then the round trip returns the original world coordinates

    Scenario: Draw the stock starfield
      Given a scene using the stock starfield
      When the view pans or zooms
      Then the same star pattern pans and zooms with the world
      And the stars retain their world positions across runs and frames
```
