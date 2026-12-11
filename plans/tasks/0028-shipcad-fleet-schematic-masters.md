# Tie fleet tracing schematics to their production masters

The [Stage schematics](../../packages/ship-cad/src/lib/reference-schematics.ts) encode independent copies of production geometry. Derive their geometry from the owners named in the [ShipCAD architecture](../../docs/specs/shipCAD/spec.md#architecture), or check stored derivatives against those masters during normal branch verification.

## Acceptance

- For each of [Wasp](../../packages/mode-a/src/lib/wasp.ts), [Scout](../../packages/mode-a/src/lib/scout.ts) and [Fighter Mk.2](../../packages/core/src/ships/fighter-mk2.ts), changing a silhouette vertex in the master updates the tracing outline automatically or fails a check that names the stale preset.
- The Fighter Mk.2 visor follows the [Core visor outline](../../packages/core/src/ships/aegis-visor.ts). Changing the master curve updates the traced visor or triggers the same check.
- At 100% reference zoom, all three presets preserve the master's bow position, beam and CAD origin at one design pixel per CAD unit. Each keeps its dashed silhouette and selected interior lines as specified by [Stage](../../docs/specs/shipCAD/editor/backdrop/spec.md#reference-sources).
