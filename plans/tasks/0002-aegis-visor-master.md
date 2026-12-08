# Draw the Advance visor Mk.1 from one master

Use the [Advance visor Mk.1 catalogue master](../../packages/design-system/src/cockpits/aegis.svg) for the Mk.1 Fighter visor in flight. The [Canvas material](../../packages/mode-a/src/lib/cockpit-material.ts) currently clips the glass to points supplied by the Fighter drawing. Coordinate that consumer with the [Mk.1 drawing move](0001-mk1-fighter-drawing.md).

## Acceptance

- Rename the visor from “Aegis” to “Advance visor Mk.1” in current user-facing labels and descriptive prose, including the cockpit catalogue, ShipCAD and the governing spec. Keep the existing `aegis` ID compatible with saved ShipCAD models. Internal identifiers and asset filenames may retain `aegis`.
- ShipCAD and the Fighter’s Canvas renderer both derive the Advance visor Mk.1 outline from the same authored geometry. A change to that geometry reaches both through the normal build.
- The fitted visor retains its Mk.1 position, scale and orientation in flight. The cockpit ID and the material treatment follow the [cockpit catalogue spec](../../docs/specs/design-system/cockpits/spec.md).
