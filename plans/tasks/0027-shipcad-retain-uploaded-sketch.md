# Keep the uploaded sketch available across source changes

Selecting a fleet preset currently releases the last successful upload. Keep the active source and the retained sketch separate in [BackdropState](../../packages/ship-cad/src/editor/backdrop-state.svelte.ts), following the [Stage page-session contract](../../docs/specs/shipCAD/editor/backdrop/spec.md#constraints).

## Acceptance

- Upload a sketch, set Reference to Over and zoom to 200%, then choose Scout. Selecting **Uploaded image** restores the same sketch at 200% and Over without reopening the file picker.
- If another upload is decoding when the designer selects Scout, Scout stays active after decoding finishes. The earlier successful upload remains selectable, and the obsolete decode releases its object URL.
- Update the [upload lifecycle tests](../../packages/ship-cad/src/editor/backdrop-state.svelte.test.ts) to cover the round trip, successful replacement and editor disposal. Each replaced or disposed sketch releases its object URL exactly once.
