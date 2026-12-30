---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-15T13:09:12Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-15T13:19:09Z"
---

# Stabilizers

## Context

A slit shows where gas leaves the hull. Its position alone cannot tell the designer whether two firing outlets reinforce a turn, cancel it or push the ship sideways. The [Editor](../spec.md) lets the designer inspect those effects about the CAD origin while shaping the ship.

## Blueprint

Place and edit stabilizers as matched port and starboard pairs mirrored across the CAD centreline. Placing one outlet creates both. Drag either outlet to move the pair or aim it on stage to mirror the new bearing on its partner. Tool Options provides numeric controls for fore/aft position, distance from the centreline and aim, and a command to delete the selected pair. Mesh, cockpit and other artwork edits preserve the mounts.

The designer assigns pairs to fire on the same side or opposite sides in a burn. The [model](../../model/spec.md) saves each pair and its firing relationship with the design. Designs without stabilizers open with zero pairs. The preview command is tool state.

Draw both outlets at their authored positions and orientations, including at idle. The stage and every [zoom preview](../../previews/spec.md) share the Mode A outlet artwork: a recessed housing, vent, bevel and cyan slit. Draw the outlets above all artwork layers regardless of layer order or which layer is active. The [SVG export](../../export/spec.md) includes equivalent vector artwork at the same positions, orientations and draw order.

### Turn preview

**Idle**, **Left** and **Right** inspect a stationary ship with only its stabilizers engaged. Idle shows the slits without firing. Left and Right use the respective Mode A single-turn commands. On the stage and in every zoom preview, draw a Mode A stabilizer plume from each active slit along its visible exhaust direction. Idle and fully cancelled turns show no plumes. SVG export always shows idle outlets. Keep editing overlays legible over the stage artwork and omit them from previews and export. On stage, mark the active outlet on each firing pair, distinguish the visible exhaust direction from the applied force direction, and show each pair’s signed lever contribution about the marked CAD origin. Show the resulting turn and net translational push separately, including zero and partial cancellation. Report direction and relative magnitude in geometry units.

Use the [editor’s coordinate mapping](../spec.md#blueprint) and the [Core Ships pair conventions](../../../../../packages/core/src/ships/stabilizers.ts). In game ship-local coordinates, a pair contributes `side × (x × fy − forceYSide × y × fx)` to the group lever. For nonzero group lever, Left selects burn side `−sign(group lever)` and Right selects its opposite. An active outlet has side `s = burn side × pair.side`, force direction `(fx, s × forceYSide × fy)` and visible exhaust direction `(−fx, s × fy)`. Use the combined force components and signed lever as [Mode A flight](../../../../../packages/mode-a/src/lib/build-flight.ts) does. [Plume emitters](../../../../../packages/mode-a/src/lib/build-renderer.ts) define the exhaust convention.

## Scenarios

```gherkin
Feature: Stabilizers

  Scenario: Keep a pair through an artwork edit
    Given I have placed a pair and dragged its port slit forward
    When I change its aim numerically, move the underlying mesh and reopen the saved design
    Then both slits retain their edited fore/aft position and mirrored aim
    When I delete the pair
    Then both slits disappear and the mesh retains its shape

  Scenario: Compare fore and aft pairs
    Given two identical transversely aimed pairs ten units forward and ten units aft of the origin
    When I assign them to fire on opposite sides and preview Left
    Then the fore and aft lever contributions reinforce and the net push is zero
    When I preview Right
    Then the other two slits fire and the turn reverses
    When I assign the pairs to the same side
    Then their signed lever contributions cancel
    And the preview shows zero turn and no selected firing outlet
```
