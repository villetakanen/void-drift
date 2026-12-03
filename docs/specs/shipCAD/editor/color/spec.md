---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T19:39:13Z"
verified: []
---

# Color

## Context

A designer can distinguish a hull, a gunmetal spine and yellow equipment on the same ship without painting individual triangles. Color assigns one fixed colormap to a whole mesh and leaves shading automatic. It has its own tool so the chooser does not add to the layer-management controls in Layers.

## Blueprint

[Color](../../selection/tools/spec.md) shows a mesh layer list and a `Colormap` chooser in its pane of the existing [Tool options](../tool-options/spec.md) sheet above Backdrop. The [Editor](../spec.md) keeps the same stage and dock. Select Layer keeps its separate [Layers pane](../mesh-selection/tool-options/spec.md) and its existing commands and controls.

### Select meshes

Color uses the shared whole-layer [selection](../../selection/spec.md). On entry, keep selected meshes in selection order, remove any selected cockpits and clear any cockpit hover. This does not select a replacement or change the [active editing layer](../spec.md#active-editing-layer). Subsequent selections follow [Layer selection](../mesh-selection/spec.md): replacing the selection or Shift-adding a mesh makes it active for editing; deselecting, clearing and hovering do not. Existing tool-switch and focus rules apply.

- **List:** Use the [Layers list](../mesh-selection/tool-options/spec.md#layer-list)'s topmost-first order, names, selection and editing marks, click and Shift-click, and arrow and Home/End navigation. Include empty meshes. Show cockpit rows grayed out and exposed as unavailable: they cannot be selected, hovered as selection candidates or reached by selection keys. Color offers no layer commands, renaming, transforms, stamp editing or cockpit editing.
- **Stage:** Use the [stage selection inputs](../spec.md#stage-selection-input) and [Layer selection](../mesh-selection/spec.md)'s selection marks, keyboard traversal and drawn-body hit test, restricted to meshes across the whole model. Pick the topmost mesh body at the pointer even if a cockpit is drawn above it; a cockpit alone is a miss. Cockpit artwork stays visible in its layer and does not receive selection marks or cockpit drags. Clicking selects; it does not apply color.
- **Keyboard position:** The list and stage share the layer keyboard position. Skip cockpits on both surfaces. If the position is on a cockpit on entry, use the first mesh in source model order as the Color navigation position without changing the remembered position or selecting it. With no meshes there is no selectable position.

### Choose a colormap

Use the Design System [SegmentedControl](../../../design-system/choices/spec.md), labelled `Colormap`, with the [Model catalog](../../model/spec.md#mesh-colormaps)'s names in catalog order. Each named segment has a swatch from its ramp. Follow native radio keyboard behavior.

| Selected meshes | Chooser state |
| --- | --- |
| None | All choices visible, disabled and unchecked; no `Mixed`. |
| One or more sharing an ID | Choices enabled; the shared colormap is checked. |
| Two or more with different IDs | Choices enabled; show `Mixed` with no segment checked. |

Choosing a segment sets only the colormap ID of every selected mesh, including meshes with no faces. Keep the selection, active layer, geometry and shade steps. The stage and all four [flight previews](../../previews/spec.md) use the resolved fills live; the next [SVG download](../../export/spec.md#file-contract) uses the same fills.

## Scenarios

```gherkin
Feature: Color

  Scenario: Enter Color with a cockpit in the layer selection
    Given Select Layer has a mesh and a cockpit selected and the cockpit is the active editing layer
    When I activate Color
    Then the Color pane replaces Layers above Backdrop and only the mesh is selected
    And the cockpit remains the active editing layer, but its list row is grayed out and cannot be selected
    When I switch back to Select Layer
    Then Layers returns with the mesh still selected and the cockpit selectable again

  Scenario: Pick mesh bodies rather than the cockpit above them
    Given Color is active and a cockpit overlaps the drawn body of a mesh
    When I click the overlap and Shift-click a second mesh body
    Then both meshes are selected in the list and on the stage, and the second is active for editing
    And neither mesh's colormap has changed
    When I click where only the cockpit is drawn
    Then neither mesh is selected and the Colormap chooser is disabled

  Scenario: Skip a cockpit when selecting by keyboard
    Given Color is active and the list shows Hull, a cockpit, and an empty mesh in that order
    And the list has focus with the keyboard position on Hull
    When I press ArrowDown
    Then the empty mesh is selected and active for editing, and the cockpit is not selected
    And the list keeps focus and the Colormap chooser is enabled

  Scenario: Color a mixed selection that includes an empty mesh
    Given Color is active with a Ship hull selected and an empty Weapon mesh in the list
    And all four flight previews are visible
    When I Shift-click the empty mesh's row
    Then the chooser shows Mixed with no segment checked
    When I choose Equipment
    Then both meshes use the equipment colormap and Equipment is checked
    And both meshes remain selected and neither mesh's geometry or shade steps change
    And the stage and the 1×, 2×, 4× and 8× previews show the hull's new fills at once
    When I switch to Add Face and build faces on the still-active empty mesh
    Then its new faces shade with the equipment colormap
```
