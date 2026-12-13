---
generated:
  by: "openai-codex/gpt-6"
  at: "2026-12-13T18:24:40Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-13T18:29:02Z"
---

# Planet Inspector

## Context

A developer inspecting a planet needs to hold its surface still while moving the sunlight across it, or watch its ground and clouds turn under a fixed light direction. Independent control of scene time and orbital angle makes either view reproducible. Each instrument shows one production drawing. A study compares two drawings by mounting two instruments.

## Blueprint

The [Lab](../spec.md) lists Planet Inspector at `/lab/planet-inspector`. It opens paused on named Mercury at 1×. The instrument stages only the selected planet and its Sun. Manual piloting and contact experiments belong to the [Flight instrument](../flight-scene-instrument/spec.md).

### Specimens and opening state

The [document schema](../../../../apps/web/src/lib/planet-inspector/config.ts) defines the accepted references, family settings, opening pose, zoom and playback defaults. The instrument validates the complete document before creating a scene. Unknown fields, unsupported references or invalid values show field-specific issues in place of the scene.

| Selection | What the inspector stages | Family controls |
| --- | --- | --- |
| Mercury, Venus, The Cradle | The fixed [Practice bodies and materials](../../game/world/planets/spec.md), including Venus's atmosphere line and The Cradle's independently turning clouds, haze and rim | None |
| Earth | A Lab-only copy of The Cradle named Earth, with the Earth ground map and the same air, clouds, physics and turns | None |
| Mercurial, Outer Mercurial | Distinct [generated bodies](../../game/world/planets/spec.md#mercurial-mineral-rock) beside the reference G7 Sun, with star/ordinal names, the inner mineral surface and the outer highlands atlas respectively | Radius in 0.1u steps |
| Habitable | A [generated Habitable world](../../game/world/planets/habitable/spec.md) with its air, ground and cloud layers | Radius, ground and cloud map |

Family inspection uses production generation at seed 2026 and Practice's nonlethal clock. The unshown ship cannot interrupt playback or seeking. A radius edit pauses and updates the same body used for collision, lighting and the gravity HUD. Both Mercurials use the shared mass profile and staged G7 placement with 1u full-body clearance between the damage and collection boundaries and 4u/s orbital travel. Habitable uses its own mass and safe-orbit rules. Radius edits preserve tick, angle, material and lighting. Invalid edits retain the previous specimen. Changing Habitable ground or clouds pauses at the current pose.

### Time, orbit and reset

| Control or event | Result |
| --- | --- |
| Surface rotation, 0–360° | Pause and seek to the nearest 1/60-second simulation tick for that fraction of the ground's first turn. Replay when seeking backward. Sun animation and all surface layers follow the tick. Keep the staged orbital angle, radius and materials. |
| Orbit, 0–360° | Pause and place the planet using its simulation orbit angle and production orbit update. Zero is positive X and angles increase toward positive Y. Keep the tick and surface phase. |
| Play / Pause | Advance from the staged tick and angle in production steps or freeze both. Both sliders follow playback and wrap across turns. Repeated paused draws preserve the pose. |
| Reset | Restore the current specimen's configured radius, materials, opening rotation, orbit, zoom and playback state. Restore production lighting defaults. An omitted orbit always uses the production starting angle, independently of opening rotation. |
| Select another specimen | Use the document's opening settings and default lighting. A family opens with the host's settings for that family when supplied, otherwise its schema defaults. |
| Replace the document | Release the old scene and open the new document at its initial state. |

Given the same named specimen, tick, staged angle and presentation settings, previous frames have no effect on the picture. Edits stay local to the instrument. The host document, game settings, saved data and Firestore retain their values.

### Picture and controls

The [production render path](../../game/render/spec.md) owns compositing, culling, caching, world HUD and lighting. The inspector selects existing flight-frame passes and supplies the [shared body-appearance adapter](../../../../apps/web/src/lib/assets/planet-appearances.ts) with the validated full-system ordinal. It adds no pass, painter, draw wrapper, visibility test or simulation field. The Sun lights the centered planet even when the Sun is offscreen.

At the top left, zoom levels 1×, 2×, 4×, 8× and 16× provide 0.5, 1, 2, 4 and 8 CSS pixels per world unit respectively. Camera and layers fill the scene element at its actual dimensions. Zoom and resize preserve the inspected tick, orbital angle and center. Play/Pause, Reset, both pose sliders and read-only scene seconds overlay the bottom of the scene without a separate bar or raised background.

The top-right side sheet groups specimen, family and lighting controls, scale in CSS px/u, visibility, measurements and optional host content. World, FX and LFX start visible. The independent world-HUD switch selects both Sun fields and the shared stage-coordinate planet HUD, including orbit, gravity boundary and name. Controls support keyboard and pointer at the Lab's 1280px minimum width. Use Svelte 5 runes, native CSS, shared tokens and [shared choice controls](../../design-system/choices/spec.md), with segmented zoom and specimen choices and switches for visibility.

Incoming intensity, shadow intensity and incident-light temperature affect only the selected production painter. The [lighting schema](../../../../packages/core/src/lib/schemas/rock-body-lighting.ts) and [production painter](../../../../packages/core/src/lib/assets/rock-body.ts) govern limits, defaults and stamp values. The pane labels temperature with approximate K, G, F and A bands at the 5000, 6000 and 7500 K boundaries. The star retains its appearance, identity and physics. The inspector validates each update and prepares the replacement before adopting it. A failure keeps the last accepted settings. Seeking, zooming and playback retain them.

### Cost, embeds and lifetime

Visible instruments measure both playing and paused frames over a rolling second. **Planets pass time** averages the production observer's milliseconds per drawn frame for the `planets` pass. **Surface redraws per second** counts completed projections by taking the production surface counter's difference across each draw, excluding preparation. During the first partial second the denominator is elapsed measurement time. A zoom change while paused can cause one surface resize and redraw. These readouts measure script work.

The [embeddable component](../../../../apps/web/src/components/lab/planet-inspector/PlanetInspector.svelte) takes unknown configuration, an optional accessible label and an optional pane snippet. Studies use the same drawing and controls inside an instrument band. A Svelte wrapper supplies custom pane content. Each instance owns its clock, simulation, surface, measurements and lighting selection. Painters share identical prepared light stamps while in use and release custom stamps with their last user.

The scene reports material loading and failure. On failure, production passes show the stock-body fallback with the same physics and world HUD. Late material results release their resources and cannot attach to a replaced or disposed scene. Hidden or offscreen instruments suspend both drawing and time. On return they resume from the held tick. Unmounting cancels animation and observers and releases instance resources.

## Scenarios

```gherkin
Feature: Planet Inspector

  Scenario: Inspect a full turn at a held orbit
    Given Venus is paused at an orbit of 120 degrees
    When I scrub Surface rotation to 360 degrees
    Then scene time and Sun animation reach one Venus turn and Orbit stays at 120 degrees
    When I move Orbit to 240 degrees
    Then the light follows the Sun and the tick and ground phase stay fixed

  Scenario: Resize a family specimen and revisit an earlier instant
    Given Mercurial opened at 27u and I changed its lighting
    When I set Radius to 36u and scrub backward
    Then the body and its gravity well retain the 36u mass, approximately 1039.17
    And the mineral surface, staged angle and lighting remain selected
    When I reset
    Then the family returns to 27u at the opening pose with default lighting

  Scenario: Compare Habitable materials at the same instant
    Given a Habitable document opens with archipelago ground and fronts clouds
    When I select violet ground and 40% clouds during playback
    Then the new combination appears at the held tick and orbit
    When I seek backward and then reset
    Then the staged maps survive the seek and the opening maps return on Reset

  Scenario: Reject a radius outside the family range
    Given a Mercurial document specifies a radius above 36u
    When a study mounts the instrument
    Then a radius-specific issue appears in place of the planet

  Scenario: Measure a held picture
    Given a loaded planet is paused and centered at 16×
    When I change incoming intensity at that tick
    Then the lighting changes without a surface redraw or a change of orbit
    And after one second at unchanged scale the redraw rate is zero while pass time measures cached frames
    When I resize the scene
    Then the planet stays centered at 8 CSS pixels per world unit

  Scenario: Return to a study comparison
    Given two playing instruments have different lighting settings
    When one scrolls offscreen while the other stays visible
    Then the visible clock continues advancing
    And the returning instrument resumes its own tick and lighting without advancing through the hidden interval
```
