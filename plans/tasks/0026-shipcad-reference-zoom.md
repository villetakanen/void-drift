---
verified:
  - by: human:ville-takanen
    at: "2026-12-11T16:01:31Z"
---

# Scale the reference around the CAD origin

Build on [0025](0025-shipcad-reference-schematics.md). Give the Stage reference its own 20–400% zoom. Replace the upload's [fit-to-stage calculation](../../packages/ship-cad/src/lib/reference-image.ts) with source-pixel dimensions in CAD units. Apply the same origin-centred scale to master geometry in drawing points (dp).

## Acceptance

- At 100%, one schematic dp spans one CAD unit. A 100 × 50 px upload spans 100 × 50 CAD units, centred on the CAD origin.
- At 20% and 400%, that upload spans 20 × 10 and 400 × 200 units respectively. A schematic point 10 dp from the origin appears 2 and 40 CAD units from it. The control enforces both limits.
- Change reference zoom at a panned view. The source scales around the CAD origin. The model, grid, guides, stage zoom readout and flight previews keep their sizes.
- Resize the stage, then change stage zoom. The source tracks the model in CAD units and retains its reference zoom value. The same transform applies in Under and Over.

## Browser coverage

Add the package-local Vitest Browser case **Size an uploaded sketch** under `packages/ship-cad` through Vite and the standard runner from [0023](0023-shipcad-stage-sheet.md). Load a known-size image and verify its stage dimensions and origin at 20%, 100% and 400% through the reference zoom control.

Check the governing [backdrop spec](../../docs/specs/shipCAD/editor/backdrop/spec.md) for human verification or waiver. Adapt the [reference geometry tests](../../packages/ship-cad/src/lib/reference-image.test.ts). Deliver this increment as one commit and push using the [development runbook](../../docs/development.md).
