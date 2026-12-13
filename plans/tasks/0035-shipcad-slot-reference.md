# Show the occupied Hangar slot in ShipCAD

Follow [Task 0034](0034-shipcad-lossless-saves.md).

Add the independent **Slot** switch to the [Stage sheet](../../docs/specs/shipCAD/editor/backdrop/spec.md#blueprint). Reuse production [`SLOT_STYLE`](../../packages/mode-a/src/lib/build-renderer.ts) for the occupied fill and outline geometry at `1 / referenceScale`. Place the bow-up footprint at the CAD origin. Draw the translucent fill below the artwork and the outline above it, between the existing Under and Over layers. Render only those two shapes.

## Acceptance

- Slot opens Off. Switching it on with an opaque module crossing the slot boundary shows the occupied fill in the exposed area, a clean outline across the module and the module’s overhang. Over guides and selection marks remain visible above the outline. Selecting a node on the outline works.
- Pan and stage zoom move and scale the footprint with the module. Reference zoom leaves the footprint fixed to the module. Closing Stage or switching tools retains Slot. Reloading resets it to Off.
- With Slot on and off, Fit to model, flight previews, saved model JSON and SVG export give the same result for the same model.

Check the rendered overhang and layer order at 1280 CSS px or wider. Exercise the switch and stage input through the [ShipCAD Vitest browser workflow](../../docs/development.md).
