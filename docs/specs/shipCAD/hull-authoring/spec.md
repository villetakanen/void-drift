---
generated:
  by: claude-code/claude-fable-5-2
  at: "2026-11-29T13:36:01Z"
verified: []
---

# Hull authoring

## Context

Ship designers need room to shape a hull’s outline and spine in [ShipCAD](../spec.md) while judging the result at its actual size in flight.

## Blueprint

With no saved workspace, `/lab/ship-cad` opens on a mirrored hull made of triangular faces in a large bow-up editor: the designer shapes its shoulders in plan view and raises or lowers its spine. [Selection](../selection/spec.md) defines the one selection every workbench surface shares and the operations that change it; this spec defines the gestures with which its tools call those operations and what each mode lets the designer edit and inspect.

| Convention | Rule |
| --- | --- |
| Editor | Enlarge the hull in an edge-to-edge viewport stage over a centered one-CAD-unit grid with 10-unit major lines and a distinct `x = 0` centreline, without prose captions around the canvas. The outline has a recognisable nose, paired shoulders and tail. |
| Mode rail | ShipCAD supplies Select Node, Select Surface and Select Object to the shared [ToolRail](../../factory/design-system/toolbar/spec.md), named Selection mode, in the left dock. Its crisp inline geometric SVG icons do not use an external icon font. |
| Select Node | Default mode: edit vertices, shoulders and spine. Show a draggable starboard shoulder slider handle, mirrored port shoulder marker and spine marker. On the handle, `ArrowLeft`/`ArrowDown` narrow, `ArrowRight`/`ArrowUp` widen, and `Home`/`End` jump to the limits. The inspector's `Hull` controls include Shoulder half-width, Spine height and `RingSlider`; the status bar shows pointer CAD coordinates, active node dimensions and hints. |
| Select Surface | Click a triangular hull face or cycle faces with the stage's arrow keys and `Home`/`End`; either replaces the surface selection with that face. Highlight the selected face on the editor stage. The inspector and status bar report its identity, `port` or `starboard` side, `ship` LCH ramp shade step (`0`–`10`) and LCH color. |
| Select Object | Click inside the hull or press `Enter`/`Space` on the stage to select the whole hull in the object selection. Frame its live CAD bounding box on the stage. The inspector reports live CAD bounds (`X` width, `Y` length, `Z` relief) and an object layer entry. The status bar reports width, length, signed spine height and the port/starboard face split; both show the triangular face count and `Mirror X` state. |
| CAD authoring space | `x` crosses the ship: negative is port, positive is starboard, and `x = 0` is the centreline. Negative `y` is forward (bow, up on screen); positive `y` is aft. `z` is height out of the screen, with `z = 0` as the baseline. |
| Game ship-local space | `gameX = -y` (forward), `gameY = x` (right); one CAD unit equals one game ship unit. |
| Inspector numeric controls | The docked inspector provides dense direct numeric entry with unit `u` for Shoulder half-width (`4` to `28` CAD units) and Spine height (`-12` to `12` CAD units in `0.5`-unit steps), with continuous range scrubbing for spine height. Clamp finite input to bounds and snap spine height to `0.5`-unit steps. On commit or `Escape`, revert invalid or non-numeric drafts without corrupting hull state. |
| Preview scale | Enlargement applies only to the editor. In every selection mode, show the hull and shading live side by side in the docked inspector at Native size (1 CSS px per CAD unit) and Flight scale (the game-owned [`BUILD_FLIGHT_SCALE`](../../../../packages/mode-a/src/lib/build-renderer.ts) CSS px per CAD unit). Previews render only hull artwork, without stage selection overlays. |
| Status bar | The compact bottom status bar retains live pointer CAD coordinates (`x`, `y`) while hovering the stage, active hull dimensions, keyboard hints, editor scale and unsaved state. Grid and Keys use independent shared [ToolToggle](../../factory/design-system/toolbar/spec.md) buttons in their existing positions. Grid controls stage grid visibility only. Retain the 26 CSS px bar height if it accommodates the full targets and visible focus. |
| Shoulder drag | Move the shoulder horizontally in or out, keeping its `y` and `z` fixed. Reflect its `x` live across the centreline. Constrain travel so neither shoulder reaches or crosses the centreline and no face folds or collapses to zero area. |
| Spine height | The editable centreline vertex is abeam of the shoulders. Its `z` defaults to `0` and ranges from `-12` to `12` CAD units inclusive in `0.5`-unit steps. Height edits preserve every `x` and `y`; all other vertices stay at `z = 0`. |
| Mirrored faces | Both edits preserve symmetry, a gap-free shared seam at `x = 0`, and outward `+z` winding and normals on every face. Recalculate normals and palette steps from the edited geometry. |
| Shading | Shade each mirrored face from its surface normal against a fixed directional upper-left (port-forward-above) light using the 11-step `ship` LCH hull ramp, `0` brightest to `10` darkest. A flat face at `z = 0` uses step `5`; no intermediate colors, manual per-face overrides, light rotation or complex multi-term scoring constants. |

### Architecture

ShipCAD owns mode activation and its side effects. Activating a mode other than
Node cancels any shoulder drag. Activation makes that mode's selection the
current one in [Selection](../selection/spec.md). Activating Surface with no
face selected replaces the surface selection with the last active face;
activating Object with no object selected selects the primary hull. Explicit
activation runs these effects even if the mode is already active, whether from
the rail or a ShipCAD shortcut. Activation keeps rail focus on the chosen tool,
hands stage focus to the chosen mode's stage control if focus was on the stage,
and otherwise leaves focus alone.

The stage, the rail and Layers hold no selection of their own: each gesture
here calls an operation on the shared [Selection](../selection/spec.md). The
last active face is the stage's own keyboard position, not part of the
selection: it is the face most recently selected, survives clearing, and is
where arrow-key cycling continues from and what activating Surface restores.
While the pointer is over the stage, the stage sets the hover candidate to the
element under it and clears the candidate when the pointer leaves.

ShipCAD handles window shortcuts. Keys starts on and enables case-insensitive
`N`, `S` and `O` for Node, Surface and Object. Shortcuts skip text-entry and
form controls: inputs other than range, button, checkbox and radio, plus
textareas, selects and contenteditable targets. Range, button, checkbox and
radio inputs do not block shortcuts; in particular, shortcuts remain available
from the Spine height scrub. Shortcuts also skip Ctrl/Meta/Alt combinations,
repeats and unavailable modes. Keys off disables
dispatch and removes the shortcuts from rail hints, accessible shortcut metadata
and status-bar text; Grid and the active mode are unchanged.

Stage Escape and an empty-stage click clear the current face or object selection
without changing the mode. The local `Primary hull` row in Layers shows and
toggles the hull in that same object selection; it is neither a mode nor a
shared tool toggle.

## Scenarios

```gherkin
Feature: Hull authoring

  Scenario: Switch selection modes
    Given Select Node is active by default with Keys enabled
    When I choose Select Surface or Select Object on the tool rail or press S or O outside a text input
    Then the chosen mode alone is active
    When I choose Select Node on the rail or press N outside a text input
    Then Select Node alone is active and both scale previews remain visible
    When I turn Keys off and press N, S or O outside a text input
    Then the active mode does not change

  Scenario: Use shortcuts in the inspector
    Given Keys is enabled
    When I press S with the Spine height scrub focused
    Then Select Surface becomes active
    When I press O in a text entry, select or contenteditable control
    Then the active mode does not change

  Scenario: Clear and reselect a face without leaving Surface mode
    Given Surface mode has a selected face and the stage has focus while the pointer hovers a rail tool
    When I press Escape
    Then the stage clears the face selection and Surface remains active
    When I press S with Keys enabled
    Then the last active face is selected again and stage focus is retained

  Scenario: Reselect the hull from the active rail tool
    Given Object mode is active and the hull has been deselected
    When I activate Select Object again on the rail
    Then the primary hull is selected again and Object remains active

  Scenario: Deselect and reselect the hull from Layers and the stage
    Given Select Object is active with the primary hull selected
    When I press the Primary hull row in Layers
    Then the stage, inspector and status bar show no selected object
    When I click inside the hull on the stage
    Then the Primary hull row shows the hull as selected

  Scenario: Inspect hull faces
    Given Select Surface is active
    When I select a face on the stage or cycle to it with the keyboard
    Then the stage highlights it and the inspector and status bar identify its side, shade step and LCH color
    When I select faces on the port and starboard sides or change the hull geometry
    Then the reported side and LCH shade step reflect the selected face and its live shading
    And the scale previews remain unannotated

  Scenario: Inspect the hull object
    Given Select Object is active
    When I select the hull on the stage
    Then the stage frames its live CAD bounding box
    And the inspector reports its live X, Y and Z bounds
    And the status bar reports its width, length, signed spine height and 5 port and 5 starboard faces
    And both report 10 faces and Mirror X state
    And the inspector shows its object layer entry

  Scenario: Shape the shoulders against the grid
    Given the seeded hull is open with the nose above the tail
    When I drag the shoulder handle outward and then inward
    Then both shoulders move along the same grid row before I release the handle
    And they stay equally far from the centreline on opposite sides
    And both previews show the changing width at their own scales

  Scenario: Drag past the inner limit
    Given the shoulders are at their narrowest permitted spacing
    When I drag the handle past the centreline
    Then the shoulders stay on their original sides
    And both faces remain visible and joined along the spine

  Scenario: Enter hull dimensions numerically in the inspector
    Given the seeded hull is open
    When I type valid shoulder half-width and spine height values
    Then the stage and side-by-side previews update to those dimensions
    When I commit values outside their permitted ranges
    Then the values clamp to their limits
    When I commit invalid text
    Then the field reverts to its last valid value and the hull remains intact

  Scenario: Raise and lower the ridge
    Given the seeded hull is open with its centreline vertex at baseline height
    When I raise the centreline vertex into a ridge across a shade step
    Then both previews show the new shading without changing the outline
    And the port slope is brighter than the starboard slope
    When I lower the vertex back to baseline height
    Then both sides update live to the flat baseline shading
    When I lower it into a valley across a shade step
    Then the starboard slope is brighter than the port slope

  Scenario: Reach the height limits
    Given the centreline vertex is at `z = 0`
    When I adjust its height in `0.5`-unit steps toward either limit
    Then I can reach `z = -12` and `z = 12` but cannot move beyond them
```
