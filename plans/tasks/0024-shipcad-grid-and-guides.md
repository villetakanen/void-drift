---
verified:
  - by: human:ville-takanen
    at: "2026-12-11T16:01:31Z"
---

# Place the grid and guides independently

Build on [0023](0023-shipcad-stage-sheet.md). In the Stage sheet’s Guides section, give Grid and Guides separate Off, Under and Over controls. Guides covers the existing vertical centreline and horizontal datum. Use the [backdrop layers](../../packages/ship-cad/src/editor/BackdropLayers.svelte) and [editor canvas](../../packages/ship-cad/src/editor/ShipCadEditor.svelte) to place overlays between the drawing and its editing marks.

## Acceptance

- Open a fresh editor with a filled hull. Grid and Guides both read Under. Where the hull is opaque it covers both.
- Set Grid to Over and Guides to Off. Grid lines cross the hull and both axes disappear. Set Grid to Off and Guides to Over. Only the two axes cross the hull.
- With both Over, guides paint above the grid. Pan and change stage zoom. Both layers track their CAD positions and keep the existing grid spacing behavior.
- Select and drag a node where the overlays cross. The editing marks stay visible above the overlays, pointer input reaches the drawing and the move succeeds.

## Browser coverage

Add the package-local Vitest Browser case **Place Grid and Guides independently** under `packages/ship-cad`. Run it through Vite with the standard runner from [0023](0023-shipcad-stage-sheet.md). Exercise independent placement on a filled hull and verify editing input still reaches a node.

Check the governing [backdrop spec](../../docs/specs/shipCAD/editor/backdrop/spec.md) for human verification or waiver. Deliver this increment as one commit and push using the [development runbook](../../docs/development.md).
