# Color chooser in ShipCAD

Open planning document, started 2 December 2026. It maps the territory for
choosing artwork colormaps in ShipCAD and settles nothing unless a point is
marked agreed with a date.

## Where this started

The [ShipCAD epic draft](../epics/shipCAD/README.md) and its
[lighting and colormaps draft](../epics/shipCAD/02-lighting-and-colormaps.md)
proposed three 11-step LCH ramps for hull, gunmetal and equipment artwork.
The [workspace draft](../epics/shipCAD/03-svg-and-agent-brief.md) proposed
per-object selection and automatic shading. Those drafts are source material;
the living specs govern the chooser.

## Settled direction

**Agreed 2 December 2026:** Color is a separate toolbar tool with its own
pane in the existing Tool options sheet. It selects meshes through both a
layer list and the stage; cockpit rows remain visible but disabled. Select
Layer retains its Layers pane and controls, and the existing stage and dock
stay. The [Color spec](../specs/shipCAD/editor/color/spec.md) governs the
interaction, including selection, mixed values and empty meshes.

| Territory | Governing intent |
| --- | --- |
| Tool and selection | [Selection tools](../specs/shipCAD/selection/tools/spec.md), [Selection](../specs/shipCAD/selection/spec.md), [Color](../specs/shipCAD/editor/color/spec.md) |
| Pane and existing workspace | [Tool options](../specs/shipCAD/editor/tool-options/spec.md), [Editor](../specs/shipCAD/editor/spec.md), [Layers pane](../specs/shipCAD/editor/mesh-selection/tool-options/spec.md) |
| Per-mesh catalog, defaults and draft compatibility | [Model](../specs/shipCAD/model/spec.md#mesh-colormaps), [ShipCAD autosave](../specs/shipCAD/spec.md#constraints) |
| Automatic shade steps | [Body shaping](../specs/shipCAD/editor/body-shaping/spec.md) |
| Live artwork and handoff | [Previews](../specs/shipCAD/previews/spec.md), [SVG export](../specs/shipCAD/export/spec.md#file-contract), [ShipCAD runtime isolation](../specs/shipCAD/spec.md#constraints) |

## Code today

The specs describe the agreed destination; the current code still uses one
ramp and has no Color tool:

- [`colormaps.ts`](../../packages/ship-cad/src/lib/colormaps.ts) exports
  `shipColors`; [`model.ts`](../../packages/ship-cad/src/lib/model.ts) derives
  shades and indexes that ramp.
- [`model-schema.ts`](../../packages/ship-cad/src/lib/model-schema.ts) stores
  neither a mesh nor a face colormap. The spec assigns the ID to the mesh and
  defines restoration of older drafts.
- [`ShipCadEditor.svelte`](../../packages/ship-cad/src/editor/ShipCadEditor.svelte),
  [`FlightPreview.svelte`](../../packages/ship-cad/src/editor/FlightPreview.svelte)
  and [`svg-master.ts`](../../packages/ship-cad/src/lib/svg-master.ts) consume
  resolved face colors. The editor uses one Tool options sheet in
  [`SideSheetDock`](../../packages/design-system/src/SideSheetDock.svelte).
- The current SVG writer embeds model metadata and resolved fills; the
  [export spec](../specs/shipCAD/export/spec.md#file-contract) defines the
  colormap-bearing result, without requiring colormap attributes on groups.

## Outside the chooser

- **Art tuning:** The draft's weapon and equipment tables are initial art
  references, not final calibration. Visual tuning is deferred; the current
  shading contract remains in [Body shaping](../specs/shipCAD/editor/body-shaping/spec.md).
- **Custom ramps:** Deferred beyond the fixed catalog in
  [Model](../specs/shipCAD/model/spec.md#mesh-colormaps).
- **Paired Markdown brief:** Separate from the chooser and SVG export; the
  [ShipCAD spec](../specs/shipCAD/spec.md) and
  [workspace draft](../epics/shipCAD/03-svg-and-agent-brief.md) describe the
  integration handoff.
- **Design System promotion:** Deferred outside the chooser. ShipCAD's
  [UI boundary](../specs/shipCAD/spec.md#architecture) permits domain-free
  workbench primitives to be promoted later; Color uses the existing
  [SegmentedControl](../specs/design-system/choices/spec.md).
