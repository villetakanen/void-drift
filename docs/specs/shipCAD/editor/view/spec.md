---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-20T04:08:54Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-20T04:10:12Z"
---

# View

## Context

Ship designers place nodes on `0.25`-unit steps and also judge the whole outline of a model that can span tens of world units. One fixed magnification cannot serve both on the [Editor](../spec.md) stage: close work needs the model larger, and the outline or a traced reference image needs it smaller or elsewhere on the stage.

View lets the designer zoom, pan and fit the stage. It changes how the designer looks at the model, not the model, so it lasts for the page session like [Stage](../backdrop/spec.md) and stays out of the [saved model](../../designs/spec.md#constraints). Marks and hit areas keep their screen size, so a node is as easy to pick at every level.

## Blueprint

| Term | Meaning |
| --- | --- |
| Level | The stage magnification in CSS px per world unit. One of `2`, `4`, `8`, `16`, `32` and `64`. |
| View centre | The CAD point at the centre of the stage. |
| View | The level and the view centre together. |

The stage stays bow-up under every view: View neither rotates nor mirrors it. Everything the [Editor](../spec.md) fixes in world units scales and moves with the view: the model, the grid and centreline, and [Stage](../backdrop/spec.md)'s reference image.

View input acts under every tool, including [Add Face](../add-face/spec.md) and [Remove Face](../remove-face/spec.md), wherever the pointer is within the stage's bounds, including over the [Previews](../../previews/spec.md) and the View controls. The stage consumes this input there, so the browser neither zooms nor scrolls the page.

| Stage input | Effect |
| --- | --- |
| Trackpad pinch, or wheel with Ctrl or ⌘ | Zoom one level per step, anchored at the pointer: the CAD point under the pointer stays under it. Spreading the fingers or rolling the wheel up zooms in. |
| Two-finger scroll or wheel without Ctrl or ⌘ | Pan. The view moves by the event's horizontal and vertical delta in CSS px, in the direction the platform scrolls a page. |
| Left-drag with Space held | Pan. The CAD point under the pointer at the press stays under the pointer until release. |

View has no keyboard shortcuts for zoom or pan.

### Zoom steps

The stage accumulates the wheel delta of a zoom gesture. When the accumulated delta reaches 50 CSS px in one direction, the view zooms one level and the accumulation restarts from zero, so one wheel event zooms at most one level. Reversing direction, or a pause of 200 ms, drops the accumulated delta. A wheel event that reports lines or pages is one whole step.

A zoom step at `2` or `64` that would leave the range changes nothing.

### Space pan

| Rule | Behaviour |
| --- | --- |
| Arming | Holding Space arms pan while focus is on a stage control, on the shoulder handle or on no control, with no pointer button down and without Ctrl, ⌘ or Alt. Key repeat changes nothing. Releasing Space, or the window losing focus, disarms it. |
| Other controls | With focus in a text field, select, button, switch, slider, rail tool, file input or any other control, Space keeps that control's meaning and never arms pan. |
| Stage controls | Space has no other action on a stage control. [Add Face](../add-face/spec.md), [Remove Face](../remove-face/spec.md), [Surface selection](../surface-selection/spec.md) and [Layer selection](../mesh-selection/spec.md) activate from the keyboard with `Enter` alone. |
| Pan drag | While pan is armed, a left press anywhere on the stage, including on a node, a face or the shoulder handle, starts a pan drag. The press, the movement and the release are View input only: they select, place, mark, remove and drag nothing, and they change neither the hover candidate nor focus. |
| Ending | The pan drag ends when the button is released or the pointer is cancelled, and the view stays where it is. Releasing Space during the drag does not end it. |
| Cursor | Over the stage the cursor is `grab` while pan is armed and `grabbing` during a pan drag. Otherwise View leaves the cursor to the active tool. |

A [light handle drag](../light/spec.md#controls), [shoulder drag](../body-shaping/spec.md) or [cockpit or circle drag](../mesh-selection/spec.md#cockpit-and-circle-drag) in progress holds the view: Space does not arm pan, and wheel and pinch change nothing until the drag ends. Wheel and pinch also change nothing during a pan drag.

### View controls

A group named `View` overlays the bottom-left corner of the stage, 16 CSS px from the stage's left and bottom edges, clear of the Previews column at the top right. It lies above the stage content, and pointer presses on it do not reach the stage. It holds these controls in one row, in this order:

| Control | Accessible name | Effect | Unavailable when |
| --- | --- | --- | --- |
| Zoom out button | `Zoom out` | One level down, anchored at the stage centre, so the view centre stays. | The level is `2`. |
| Level readout | None; its text is the level, such as `8 px/u`. | None. It is text, not a control. | Not applicable. |
| Zoom in button | `Zoom in` | One level up, anchored at the stage centre. | The level is `64`. |
| Fit button | `Fit to model` | Fit to model. | Never. |

The three buttons are [Toolbar](../../../design-system/toolbar/spec.md) **ToolButton** command buttons in one host-named group. That contract owns their density, Tab stops, native `Enter` and Space activation and unavailable state, including a focused button keeping focus when it becomes unavailable. Activating a button leaves focus on it.

The readout shows the level as `<level> px/u` whichever input changed it. It announces each level change once, politely, as `Zoom <level> pixels per unit`, within the [developer-tool scope](../../../../DESIGN.md#developer-facing-applications).

### Fit to model

Fit to model takes the bounding box, in plan, of every node, placed cockpit footprint and complete circle disc. It clamps the box midpoint to the view centre bounds below, independently on each axis. With that clamped centre, Fit chooses the largest listed level at which the box fits inside the stage with at least 32 CSS px to spare on every side, or `2` if no level meets that padding. Fit ignores what overlays the stage.

A model with no nodes, cockpits or circles fits to level `8` with the view centre at the CAD origin.

### Constraints

| Rule | Behaviour |
| --- | --- |
| Opening view | The editor applies [Fit to model](#fit-to-model) once, to the [opened model](../../designs/spec.md#constraints) at the stage's opening size. |
| Page session | The view lasts for the page session. It is in neither the model draft nor `localStorage`, and a reload returns to the opening view of the restored model. |
| View only | A view change changes neither the model, the [Selection](../../selection/spec.md), the mode, the active tool, pending points, the Stage settings nor the draft. |
| No following | While working on the same design, only View input, the View controls, a stage resize and opening the editor change the view. Selecting, keyboard traversal and model edits never move it, including when their target is outside the stage. |
| View centre bounds | The view centre stays inside [Body shaping](../body-shaping/spec.md#blueprint)'s signed node bounds (`-64` to `64` world units on each axis), so part of the space a node can occupy is always on the stage. A pan stops at the bound on each axis independently. A zoom whose anchor would carry the view centre past a bound stops the centre at the bound. |
| Stage resize | A change in the stage's size, including from collapsing or restoring the [Options](../../workbench/side-sheets/spec.md) sheet, keeps the level and the view centre. It does not fit again. |
| Constant screen size | Node marks, selection and hover marks, pending-point marks, Add Face's preview lines, grid and centreline line widths, node hit areas and the shoulder handle with its offset from the node are sized in CSS px and are the same at every level. Faces, meshes, cockpits and circles are hit by their drawn shape in the current view. |
| Pointer state | After a view change, whatever follows the pointer matches the CAD point now under it: the hover candidate, Add Face's preview and Remove Face's pointer aim. Keyboard positions and keyboard aim are CAD positions and stay where they are. |
| Adaptive grid | With `Grid` Under or Over, the one-unit lines show only while they are at least 8 CSS px apart, which is at levels `8` and above. The 10-unit major lines show at every level. The guides show at every level when Guides is Under or Over. |
| Practice sky | The Stage sheet's Practice sky keeps its stationary camera pose and covers the whole stage under every view. It neither scales nor moves with the view. |
| Previews | The [Previews](../../previews/spec.md) keep their fixed flight zooms, size and framing under every view. |
| Drawing | The stage follows the [render model](../../../game/render/spec.md). A view change is a change of transform: the browser scales and positions the model and the reference image, and nothing loops over pixels. The stage draws grid lines only for the CAD area the view shows. |

## Scenarios

```gherkin
Feature: View

  Scenario: Open on the fitted model
    Given this browser has no saved ShipCAD designs or legacy autosave for this origin
    When I open /lab/ship-cad
    Then the whole seeded model shows on the stage at the level and view centre Fit to model gives
    And the View group shows Zoom out, the level readout, Zoom in and Fit to model at the bottom left of the stage
    And no View control overlaps a zoom preview

  Scenario: Pinch to zoom at the pointer
    Given the level is 8 and the pointer is over the CAD point x = 10, y = -4, away from the stage centre
    When I pinch outward until the accumulated wheel delta reaches 50 CSS px
    Then the level is 16 and the readout shows 16 px/u
    And the CAD point x = 10, y = -4 is still under the pointer
    And the model, the selection, the mode and the active tool are unchanged

  Scenario: Turn many small pinch events into single steps
    Given the level is 8
    When a pinch sends wheel events of 10 CSS px each in one direction without pausing
    Then the level stays 8 through the fourth event and becomes 16 at the fifth
    And it becomes 32 at the tenth

  Scenario: Drop an unfinished pinch
    Given the level is 8 and a pinch has accumulated 40 CSS px towards zooming in
    When the gesture pauses for 200 ms and then sends 20 CSS px more
    Then the level is still 8

  Scenario: Zoom one level for one large wheel event
    Given the level is 8
    When I hold Ctrl and roll the wheel up once, sending a delta of 120 CSS px
    Then the level is 16

  Scenario: Stop zooming at the ends of the range
    Given the level is 64
    When I pinch outward over the stage
    Then the level stays 64 and the view centre does not move
    And the page is neither zoomed nor scrolled

  Scenario: Pan with a two-finger scroll
    Given the level is 16 and the view centre is x = 0, y = 0
    When I scroll over the stage by 160 CSS px rightwards and 80 CSS px downwards without Ctrl or ⌘
    Then the view centre is x = 10, y = 5 and the level is 16
    And the grid, the model and the reference image moved together
    And the page did not scroll

  Scenario: Stop a pan at the edge of the node ranges
    Given the level is 8 and the view centre is x = 60, y = 62
    When I scroll right and down by 24 CSS px on each axis
    Then the view centre is x = 63, y = 64

  Scenario: Pan with Space and a left-drag
    Given Select Node is active with the nose selected and the stage selector focused
    When I hold Space
    Then the cursor over the stage is grab
    When I press the left button on another node and drag 80 CSS px to the left
    Then the cursor is grabbing and the CAD point I pressed stays under the pointer
    And the nose alone is still selected
    When I release the button and then Space
    Then the view stays where the drag left it and the cursor is the tool's own

  Scenario: Pan in Add Face without placing a point
    Given Add Face is active with one pending point and its stage control focused
    When I hold Space, left-drag the stage and release both
    Then the view has moved and one point is still pending

  Scenario: Press Space on a stage control without dragging
    Given Add Face is active with its stage control focused and one pending point
    When I press and release Space without pressing a pointer button
    Then no point is placed, one point is still pending and the view has not moved

  Scenario: Keep Space for a focused control
    Given Practice sky is on and its switch has focus
    When I hold Space
    Then the cursor over the stage is the active tool's own, not grab
    When I release Space
    Then Practice sky is off and the view has not moved

  Scenario: Hold the view during a shoulder drag
    Given I am dragging the shoulder handle in Select Node
    When I press Space and roll the wheel
    Then the view does not change and the handle still follows the pointer

  Scenario: Zoom with the buttons
    Given the level is 8 and the view centre is x = 6, y = -10
    When I activate Zoom in
    Then the level is 16, the readout shows 16 px/u and the view centre is still x = 6, y = -10
    And Zoom in keeps focus

  Scenario: Reach the ends of the range with the buttons
    Given the level is 32 and Zoom in has focus
    When I press Enter
    Then the level is 64 and Zoom in is unavailable, still visible and still focused
    When I press Enter again
    Then the level stays 64
    When I activate Zoom out five times
    Then the level is 2, Zoom out is unavailable and Zoom in is available

  Scenario Outline: Fit to model
    Given the stage is 1200 CSS px wide and 800 CSS px high
    And the model's nodes span x = <x min> to <x max> and y = <y min> to <y max>
    And I have zoomed and panned away from the model
    When I activate Fit to model
    Then the level is <level> and the view centre is x = 0, y = <centre y>
    And the model is unchanged

    Examples:
      | x min | x max | y min | y max | level | centre y |
      | -20   | 20    | -30   | 26    | 8     | -2       |
      | -10   | 10    | -15   | 15    | 16    | 0        |
      | -10   | 10    | -11.5 | 11.5  | 32    | 0        |

  Scenario Outline: Edit opposite corners of a broad hull
    Given a Corvette-sized hull spans both signed bounds on X and Y
    And a free node is at x = <x>, y = <y>
    When I fit the hull, zoom in and pan to that corner
    And I select the node and nudge Y a quarter WU toward the origin where the edit is valid
    Then the selected node moves inward to y = <next>

    Examples:
      | x   | y   | next   |
      | -64 | -64 | -63.75 |
      | 64  | 64  | 63.75  |

  Scenario: Open with a cockpit beyond the node ranges
    Given the saved model contains only an Aegis cockpit placed at x = 100, y = -100
    When I open ShipCAD with a stage 1200 CSS px wide and 900 CSS px high
    Then the level is 8 and the view centre is x = 64, y = -64

  Scenario: Fit an empty model
    Given the model has one empty mesh, no nodes, cockpits or circles
    And the level is 32 and the view centre is x = 12, y = 12
    When I activate Fit to model
    Then the level is 8 and the view centre is the CAD origin

  Scenario: Reload resets the view and restores the saved model
    Given I have moved a node and the only design has autosaved
    And the level is 32 and I have panned away from the model
    When I reload ShipCAD
    Then the edited model opens
    And the view is Fit to model for that model, not the level and view centre I left

  Scenario Outline: Adapt the grid to the level
    Given Grid and Guides are Under
    When the level is <level>
    Then the one-unit lines are <one-unit lines>
    And the 10-unit lines and the centreline show

    Examples:
      | level | one-unit lines |
      | 2     | hidden         |
      | 4     | hidden         |
      | 8     | shown          |
      | 64    | shown          |

  Scenario: Keep marks and hit areas the same size
    Given Select Node is active with one node selected at level 8
    When I zoom to 64 and then to 2
    Then the node's selection mark has the same size in CSS px at each level
    And at each level a click the same number of CSS px from a node's centre hits or misses it alike
    And the faces between the nodes grow and shrink with the level

  Scenario: Keep the view when the stage resizes
    Given the level is 16 and the view centre is x = 4, y = -8
    When I collapse the Options sheet
    Then the stage is wider, the level is 16 and x = 4, y = -8 is at the centre of the stage

  Scenario: Leave the previews alone
    Given all four zoom previews are visible and a ship spans 20 world units
    When I zoom the stage to 64, pan it and then activate Fit to model
    Then the ship spans 10, 20, 40 and 80 CSS px in the 1×, 2×, 4× and 8× panes throughout
    And each pane keeps its size and position
```
