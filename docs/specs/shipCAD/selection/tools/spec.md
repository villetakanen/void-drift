---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-20T15:05:55Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-20T15:10:22Z"
---

# Selection tools

## Context

Ship designers choose whether they are working on a model's nodes, surfaces, or whole layers in [ShipCAD](../../spec.md), from the tool rail or the keyboard, without losing what they had selected in the other two.

## Blueprint

Select Node, Select Surface and Select Layer call Set mode on the [Selection](../spec.md) model. Activating any of them makes the remembered selection for its mode current without editing it.

| Rail | Order | Tool | Mode set | Shortcut |
| --- | --- | --- | --- | --- |
| Selection mode | 1 | Select Node | Select Node, active in the [opening selection](../../spec.md#constraints) | `N` |
| Selection mode | 2 | Select Surface | Select Surface | `S` |
| Selection mode | 3 | Select Layer | Whole-layer selection | `M` |
| Selection mode | 4 | [Color](../../editor/color/spec.md) | Whole-layer selection, scoped to meshes and circles | None |
| Selection mode | 5 | [Light](../../editor/light/spec.md) | Keep the current mode | None |
| Build | 1 | [Add Face](../../editor/add-face/spec.md) | Select Node | `F` |
| Build | 2 | [Remove Face](../../editor/remove-face/spec.md) | Select Surface | `R` |
| Build | 3 | [Split Edge](../../editor/split-edge/spec.md) | Select Node | `E` |
| Build | 4 | [Curve Edge](../../editor/curve-edge/spec.md) | Select Node | — |

The tool surface has one active tool. Color and the Build tools set their backing mode as shown in the table, which supplies their current selection and the kind of their hover candidate, without activating the corresponding Select tool. Where a ShipCAD spec says Select Node, Select Surface or Select Layer is active, it means the tool, not just the mode.

The [Editor](../../editor/spec.md) and its mode specs own stage gestures, hover, clearing the selection and what the designer can select, edit and inspect in each mode.

### Architecture

| Part | Responsibility |
| --- | --- |
| [Selection](../spec.md) | Records the active mode and remembers a selection per kind. Defines Set mode. |
| [Toolbar controls](../../../design-system/toolbar/spec.md) | Own the grouped surface, the rail's exclusive checked state, rail navigation, hints and feedback. |
| ShipCAD editor | Places one Toolbar surface in the left dock holding the selection tools as a rail named Selection mode and, directly below it, the editing tools as a separate rail named Build. Holds the active tool and supplies it to both rails. Supplies each tool's name, icon, availability, checked state and advertised shortcut; binds the shortcuts; hands focus off after activation. |

Each rail checks the active tool when it holds that tool and checks nothing otherwise, so one tool is checked across both rails. Select Node, Select Surface and Select Layer reflect the active mode when a Select tool is active. When Color is active, the Selection mode rail checks Color, not Select Layer. While a Build tool is active the Selection mode rail checks nothing, even though the model has an active selection mode.

Each icon is crisp inline geometric SVG drawn in the editor; ShipCAD loads no icon font.

### Constraints

| Boundary | Rule |
| --- | --- |
| Selection on activation | Activation from a rail or a shortcut makes the tool active. Every tool except Light calls Set mode. An empty remembered selection stays empty. Color also applies its [colorable layer entry rule](../../editor/color/spec.md#select-colorable-layers). |
| One active tool | Activating a different tool leaves the old one, including when both use the same selection mode. A mode set from another workbench surface makes that mode's Select tool active. Leaving a Build tool changes no kind's remembered selection; the Build tool owns what else it drops. |
| Re-activation | Activating the tool that is already active changes neither the mode nor any selection. |
| Shortcuts | `N`, `S`, `M`, `F`, `R` and `E` activate their tool from anywhere in the window, in either letter case. They are always on. |
| Shortcut skips | A shortcut does nothing when the key event targets a text-entry control (an input other than range, button, checkbox or radio; a textarea; a select; contenteditable content), when Ctrl, Meta or Alt is held, when the key is auto-repeating, or when its tool is unavailable. Range, button, checkbox and radio inputs do not block it. |
| Focus handoff | After activation: if focus was in either rail, it is on the chosen tool; if focus was on a stage control, it moves to the chosen tool's stage control; if focus was on a [Tool options](../../editor/tool-options/spec.md) control that activation removes, including its Restore control when Select Layer opens the sheet, it moves to the chosen tool's stage control; anywhere else, focus stays where it was. |

## Scenarios

```gherkin
Feature: Selection tools

  Scenario: Open on Select Node
    Given no mode has been chosen
    When the editor opens with ShipCAD's opening selection
    Then the Selection mode rail lists Select Node, Select Surface, Select Layer, Color and Light in that order with Select Node checked
    And the Build rail below it lists Add Face, Remove Face, Split Edge and Curve Edge in that order, all unchecked

  Scenario: Switch modes from the rail and the keyboard
    Given Select Node is active
    When I choose Select Surface on the rail
    Then Select Surface alone is active and checked
    When I press m
    Then Select Layer alone is active and checked
    When I press N
    Then Select Node alone is active and checked

  Scenario: Return to what was selected in a mode
    Given Select Surface is active with two faces selected
    When I activate Select Layer and then Select Surface
    Then the same two faces are the current selection

  Scenario: Activate a mode with nothing remembered
    Given Select Node is active and no face, mesh or cockpit is selected
    When I activate Select Surface
    Then Select Surface is active and no face is selected
    When I activate Select Layer
    Then Select Layer is active and no layer is selected

  Scenario: Re-activate the active tool
    Given Select Layer is active and the selection has been cleared
    When I activate Select Layer again on the rail or press M
    Then Select Layer remains active and no layer is selected

  Scenario: Follow a mode set from another surface
    Given Select Node is checked on the rail
    When another workbench surface sets the mode to Select Surface
    Then the rail shows Select Surface checked

  Scenario: Check one tool across both rails
    Given Select Surface is active with two faces selected and three nodes in the remembered node selection
    When I press F or choose Add Face on the Build rail
    Then Add Face alone is checked and the Selection mode rail has no checked tool
    And the remembered face selection holds the same two faces and the remembered node selection the same three nodes
    When I press F again
    Then Add Face remains active and nothing else changes
    When I press S
    Then Select Surface alone is checked, Add Face is unchecked and the same two faces are the current selection
    When I press F and then choose Select Node on the rail
    Then Select Node alone is checked with the same three nodes selected

  Scenario: Switch tools without switching the backing mode
    Given Select Surface has stage focus and a face selected
    When I press R
    Then Remove Face alone is checked and focus moves to its stage control
    And the surface selection is unchanged and Options shows no Link or Unlink commands
    When I press S
    Then Select Surface alone is checked with stage focus and the same face selected
    And Options shows Link and Unlink again

  Scenario: Switch between Color and Select Layer in the same mode
    Given Color is active with one mesh selected and stage focus
    When I press M
    Then Select Layer alone is checked and the Layers on stage selector has focus
    And the same mesh is selected and Options shows Layers

  Scenario: Switch from Select Node to Split Edge without changing the backing selection
    Given Select Node has stage focus with two nodes selected and the model has faces
    When I press E
    Then Split Edge alone is checked, its stage control has focus and Options shows no Node options controls
    And the node selection still holds the same two nodes

  Scenario: Skip shortcuts that are not meant for the tools
    Given Select Node is active
    When I press S in a text input, a select or contenteditable content
    Then Select Node remains active
    When I press S with Ctrl, Meta or Alt held
    Then Select Node remains active
    When I press S with a range input focused
    Then Select Surface is active
    When I hold N until it repeats and choose Select Layer on the rail while still holding it
    Then Select Layer remains active

  Scenario: Hand focus to the chosen tool or stage control
    Given Select Node is active
    When I press S while a rail tool has focus
    Then focus is on Select Surface in the rail
    When I press N while the Select Surface stage control has focus
    Then focus is on the Select Node stage control
    When I press F while the Select Node stage control has focus
    Then focus is on the Add Face stage control
    When I press M while the Options collapse button has focus
    Then focus stays on that collapse button
    When I collapse Options and press M with its Restore control focused
    Then Options opens and focus moves to the Layers on stage selector

  Scenario: Move focus from a Tool options control the mode change removes
    Given Select Node is active with a node selected and the Z height slider focused
    When I press S
    Then Select Surface is active and Options shows no slider
    And focus is on the Select Surface stage control
```
