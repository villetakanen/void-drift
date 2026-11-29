---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-11-29T15:26:08Z"
verified: []
---

# Previews

## Context

Ship designers use [ShipCAD](../spec.md) to judge how the ship they are editing reads at the zoom levels used in flight.

## Blueprint

A separate Zoom previews [ToolToggleRail](../../factory/design-system/toolbar/spec.md) shares the left toolbar with Selection mode. Its 1×, 2×, 4× and 8× toggles are all on when the editor opens. Each toggle independently shows or hides the pane at its zoom.

Visible panes overlay the editor area in a vertical column in 1×, 2×, 4×, 8× order, with equal widths and differing heights. The first visible pane starts at the top right, 16 CSS px below the editor's top edge, with 8 CSS px between adjacent visible panes.

The panes show the current ship through the [game renderer](../../game/render/spec.md), with the [Practice flight sky](../../game/render/flight-sky/spec.md) as the only backdrop. The images contain just the ship and sky, without captions, editor marks or flight instruments.

Each pane uses one fixed [Speed camera](../../game/camera/speed-camera/spec.md) zoom level. The scale measures displayed CSS pixels per world unit and is independent of pane dimensions, display pixel density and editor magnification.

| Zoom | CSS px per world unit |
| --- | --- |
| 1× | 0.5 |
| 2× | 1 |
| 4× | 2 |
| 8× | 4 |

## Scenarios

```gherkin
Feature: Previews

  Scenario: See the ship against the Practice sky
    Given a ShipCAD workspace
    When I open the editor
    Then four equal-width panes of differing heights flow down from the top right of the editor at the specified spacing
    And each pane shows only the game-rendered ship against the Practice sky at its own zoom

  Scenario: Edit the ship across selection modes
    Given all four zoom previews are visible in Select Node
    When I change the model's geometry
    Then all four previews show the model and its updated shading live at their respective scales
    When I switch to Select Surface and then Select Object
    Then all four previews remain visible without selection or hover marks

  Scenario: Hide and restore one zoom preview
    Given all four zoom previews are visible
    When I turn off 2× in the Zoom previews rail
    Then the 1×, 4× and 8× panes remain visible with 8 CSS px between adjacent panes
    When I turn 2× back on
    Then its pane returns between 1× and 4×

  Scenario: Keep flight zoom independent of the editor
    Given a ship spans 20 world units in the game renderer
    When I view it in the four panes
    Then it spans 10, 20, 40 and 80 CSS px at 1×, 2×, 4× and 8× respectively
```
