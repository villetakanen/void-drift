---
verified:
  - by: human:ville-takanen
    at: "2026-12-11T16:01:31Z"
---

# Move ShipCAD backdrop controls into Stage

Add Stage to the standard right dock in the order specified by [ShipCAD side sheets](../../docs/specs/shipCAD/workbench/side-sheets/spec.md). Move the existing [backdrop controls](../../packages/ship-cad/src/editor/BackdropSection.svelte) out of Options. Keep the display state owned by the [editor](../../packages/ship-cad/src/editor/ShipCadEditor.svelte) across sheet hide and restore.

## Acceptance

- At 1280 px or wider, Stage opens, hides and restores through the standard dock. Options shows the current tool's controls and Designs opens the library.
- Practice sky starts off. Enable it in Stage, hide Stage, change tool and restore Stage. The sky remains visible and the switch remains on. Grid and image controls remain reachable during this increment.
- The existing toolbar, stage zoom and flight previews keep their controls and behavior.

## Browser coverage

Add the package-local Vitest Browser case **Supply the workbench sheets** under `packages/ship-cad`. Mount the workbench through Vite and exercise the dock through its visible controls. Configure the standard test runner to collect and run ShipCAD browser cases, and verify this case runs through that entry point.

Check the governing [backdrop](../../docs/specs/shipCAD/editor/backdrop/spec.md) and side-sheet specs for human verification or waiver before implementation. Deliver this increment as one commit and push using the [development runbook](../../docs/development.md).
