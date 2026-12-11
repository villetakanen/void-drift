---
verified:
  - by: human:ville-takanen
    at: "2026-12-11T16:01:31Z"
---

# Compare the drawing with three ship schematics

Build on [0024](0024-shipcad-grid-and-guides.md). Add Wasp, Scout and Fighter Mk.2 to Stage as alternatives to a local image. Derive dashed hull outlines and distinguishing internal lines from the current drawing geometry. Preserve each master's dimensions, CAD origin and bow-up orientation.

| Source | Geometry to consult |
| --- | --- |
| Wasp | [Upright Wasp facets](../../packages/mode-a/src/lib/wasp.ts) |
| Scout | [Upright Scout facets](../../packages/mode-a/src/lib/scout.ts) |
| Fighter Mk.2 | [Current post-0.8 Fighter Mk.2 drawing](../../packages/core/src/ships/fighter-mk2.ts) |

## Acceptance

- On a fresh visit Wasp is selected and Reference reads Off. Select each preset starting from Off. Its schematic appears Under. Compare the outline, internal lines, bow position and beam against its source.
- Switch to Over and change sources. The new source remains Over. On either side of the hull the bottom-to-top order is reference, grid, guides. Editing marks stay above every layer.
- Choose a readable local image while Off. It appears Under. A rejected file preserves the active source and placement and displays the existing error. If a slow upload finishes after a newer preset selection, the preset stays selected.
- Switching between uploads and presets or closing the editor releases unused object URLs. Hiding Stage preserves the active source and placement. Reload restores Wasp and Off.

## Browser coverage

Add two package-local Vitest Browser cases under `packages/ship-cad` through Vite and the standard runner from [0023](0023-shipcad-stage-sheet.md). **Trace above an opaque hull** places a reference Over and edits a node through it. **Reject an unreadable replacement** chooses invalid image bytes after a valid reference and verifies the visible error, retained source and placement.

Check the governing [backdrop spec](../../docs/specs/shipCAD/editor/backdrop/spec.md) for human verification or waiver. Adapt the [existing upload state and tests](../../packages/ship-cad/src/editor/backdrop-state.svelte.test.ts). Deliver this increment as one commit and push using the [development runbook](../../docs/development.md).
