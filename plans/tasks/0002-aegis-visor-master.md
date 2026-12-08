# Give Core the standalone Advance visor Mk.1 master

[Factory Repair 4](../../docs/epics/factory-repair-4/work-package.md) puts ship artwork in Core. After the [Mk.1 Fighter drawing move](0001-mk1-fighter-drawing.md), the [Fighter hull master](../../packages/core/assets/ships/fighter.svg) lives in Core. Move the visor to Core as a [separate SVG master](../../packages/core/assets/ships/aegis.svg). The visor defines its artwork. The Fighter selects and places it.

## Acceptance

- Follow the epic’s spec-first path. The reviewed [Core ships spec](../../docs/specs/core/ships/spec.md) and [cockpit catalogue spec](../../docs/specs/design-system/cockpits/spec.md) agree that standalone ship artwork such as this visor master can live in Core before the asset moves.
- The visor has one authored SVG under `packages/core/assets/ships/`. The catalogue can display it with the Fighter hull asset absent. Changing its placement on the Fighter leaves the standalone visor and its placement in saved ShipCAD models intact.
- A temporary outline edit to the Core visor master appears in both a ShipCAD cockpit stamp and the Fighter’s [in-flight Canvas visor](../../packages/mode-a/src/lib/cockpit-material.ts) through the normal build. With the original outline restored, the fitted visor retains its position, scale, orientation and material treatment.
- Current catalogue and ShipCAD labels and descriptive prose call it **Advance visor Mk.1**. A saved ShipCAD model using the existing `aegis` ID still resolves the visor. Internal identifiers and filenames may retain `aegis`.
