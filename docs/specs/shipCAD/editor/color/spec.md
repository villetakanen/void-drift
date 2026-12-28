---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-20T09:10:32Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-20T14:11:38Z"
---

# Color

## Context

A designer can distinguish a hull, a gunmetal spine and yellow equipment on the same ship without painting individual triangles. Color assigns one fixed colormap to a mesh or circle and preserves each surface’s shade adjustment. It has its own tool so the chooser does not add to the layer-management controls in Layers.

## Blueprint

[Color](../../selection/tools/spec.md) shows a layer list and a `Colormap` chooser in the [Tool options pane](../tool-options/spec.md). The [Editor](../spec.md) keeps the same stage and dock. Select Layer keeps its separate [Layers pane](../mesh-selection/tool-options/spec.md) and its existing commands and controls.

### Select colorable layers

Color uses the shared whole-layer [selection](../../selection/spec.md). On entry, keep selected meshes and circles in selection order, remove any selected cockpits and clear any cockpit hover. This does not select a replacement or change the [active editing layer](../spec.md#active-editing-layer). Subsequent selections follow [Layer selection](../mesh-selection/spec.md): replacing the selection or Shift-adding a mesh or circle makes it active for editing; deselecting, clearing and hovering do not. Existing tool-switch and focus rules apply.

- **List:** Show layers topmost first with the [Layers naming rule](../mesh-selection/tool-options/spec.md#layer-list), shared selection and hover marks, and the active layer marked `Editing`. Clicking a colorable row selects it exclusively. Shift-click toggles it. Hovering a colorable row sets the shared hover candidate and leaving clears it. ArrowUp and ArrowDown select the previous or next available colorable layer in displayed order, stopping at either end. Home and End select the first or last available colorable layer. Include empty meshes. Show cockpit rows grayed out and exposed as unavailable: they cannot be selected, hovered as selection candidates or reached by selection keys. Color offers no layer commands, renaming, transforms, stamp editing or cockpit editing.
- **Stage:** Use the [stage selection inputs](../spec.md#stage-selection-input) and [Layer selection](../mesh-selection/spec.md)'s selection marks, keyboard traversal and drawn-body hit test, restricted to meshes and circles across the whole model. Pick the topmost mesh body or circle disc at the pointer even if a cockpit is drawn above it; a cockpit alone is a miss. Cockpit artwork stays visible in its layer and does not receive selection marks or cockpit drags. Clicking selects; it does not apply color.
- **Keyboard position:** The list and stage share the layer keyboard position. Skip cockpits on both surfaces. If the position is on a cockpit on entry, use the first mesh or circle in source model order as the Color navigation position without changing the remembered position or selecting it. With no meshes or circles there is no selectable position.

### Mesh colormaps

Each mesh or circle has one ShipCAD colormap ID; faces and panels inherit that colormap. Colormaps supply mesh face fills and [circle gradients](../../model/circles/spec.md). Cockpits and stamps retain their own artwork. The [Model](../../model/spec.md) stores only the ID, not token names or resolved values.

The table lists the colormap IDs, chooser labels and shade-token prefixes in chooser order. For each mesh face, ShipCAD reads the shade value from the [Design System facet shade ramp](../../../design-system/facet-shade-ramps/spec.md) using the prefix and stop label. The CSS values are defined in the [token declarations](../../../../../packages/design-system/src/styles/facet-shade-ramps.css).

| ID | Name | Artwork | Design System token prefix |
| --- | --- | --- | --- |
| `ship` | Ship | Hull whites and cyan-slates. | `--facet-ship-` |
| `weapon` | Weapon | Gunmetal blacks. | `--facet-weapon-` |
| `equipment` | Equipment | Chartreuse yellows. | `--facet-equipment-` |
| `adv-mk2` | ADVmk.2 | Oxidized verdigris ablative ceramic armor. | `--facet-adv-mk2-` |
| `chrome` | Chrome | Cool steel, near-neutral silver and warm highlights. | `--facet-chrome-` |

Append the stop label for the face's shade step to the prefix. ShipCAD steps `0` through `10` run brightest to darkest, so they map to `95`, `80`, `70`, `60`, `50`, `40`, `30`, `20`, `10`, `05`, `01`, respectively. Unadjusted flat faces use step `5`, stop `40`.

The seeded Hull and each new mesh start with `ship`, regardless of the active or selected layer's colormap. Accept only the catalog IDs in saved models. Restore a mesh saved without a colormap as `ship`; an explicit unknown ID fails the model schema.

### Choose a colormap

Use the Design System [SegmentedControl](../../../design-system/segmented-control/spec.md), labelled `Colormap`, with the [colormap names](#mesh-colormaps) in catalog order. Each named segment has a swatch from its ramp. Follow native radio keyboard behavior.

| Selected meshes and circles | Chooser state |
| --- | --- |
| None | All choices visible, disabled and unchecked; no `Mixed`. |
| One or more sharing an ID | Choices enabled; the shared colormap is checked. |
| Two or more with different IDs | Choices enabled; show `Mixed` with no segment checked. |

Choosing a segment sets only the colormap ID of every selected mesh and circle, including meshes with no faces. Keep the selection, active layer, geometry and shade steps. The stage and all four [flight previews](../../previews/spec.md) use the resolved fills live; the next [SVG download](../../export/spec.md#file-contract) uses the same fills.

## Scenarios

```gherkin
Feature: Color

  Scenario: Enter Color with a cockpit in the layer selection
    Given Select Layer has a mesh and a cockpit selected and the cockpit is the active editing layer
    When I activate Color
    Then the Color pane replaces Layers and only the mesh is selected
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

  Scenario: Recolor a mesh and a circle together
    Given Color is active with a Ship mesh and a recessed Weapon circle selected
    When I choose Chrome
    Then the mesh and circle use Chrome and the circle retains its recessed gradient

  Scenario: Choose Chrome for a mesh
    Given Color is active with a Ship mesh selected and an unadjusted flat face on that mesh
    When I choose Chrome, the segment immediately after ADVmk.2
    Then Chrome is checked and the selected mesh stores `chrome` as its colormap ID
    And the flat face uses `--facet-chrome-40` without changing the selection, active layer or shade step

  Scenario: Restore a legacy mesh alongside an explicit colormap
    Given an otherwise valid saved model has a mesh with colormap `weapon` followed by a mesh saved without a colormap
    When I reopen ShipCAD and inspect the meshes in Color
    Then the first mesh uses `weapon` and the second uses `ship`

  Scenario Outline: Resolve shade steps against the Design System ramp
    Given a saved model has a Weapon mesh with a face with zero adjustment whose geometry yields shade step <step>
    When I reopen the design in ShipCAD
    Then the stage and visible flight previews use the value of `<token>` for that face
    And the mesh still stores `weapon` as its colormap ID

    Examples:
      | step | token             |
      | 0    | --facet-weapon-95 |
      | 5    | --facet-weapon-40 |
      | 10   | --facet-weapon-01 |

  Scenario: Start a new mesh without inheriting color
    Given Select Layer is active with a mesh using `weapon` selected
    When I choose Add mesh and then activate Color
    Then the new empty mesh is selected and Ship is checked
    And the original mesh still uses `weapon`

  Scenario: Reject an explicit unknown colormap ID
    Given an otherwise valid saved model has a mesh with colormap `custom`
    When I reopen ShipCAD
    Then ShipCAD rejects the saved model under the model schema instead of substituting `ship`
```
