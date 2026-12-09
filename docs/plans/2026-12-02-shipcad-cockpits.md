# Cockpits in ShipCAD

Open planning document, started 2 December 2026. It maps the territory for
authoring cockpits in ShipCAD and settles nothing unless a point is marked
agreed with a date.

## Where this started

The [Design System cockpit spec](../specs/design-system/cockpits/spec.md) and
[`cockpits/index.ts`](../../packages/design-system/src/cockpits/index.ts)
provide three approved bow-up SVG masters, `daehan`, `aegis` and `lhi`, a
catalog with footprints, and `toCockpitSvgStamp`. The spec defers migration of
existing ShipCAD and Mode A consumers. The masters are centred on `(0, 0)`, at
fixed production size and orientation.

ShipCAD already has cockpit-shaped infrastructure, but not a cockpit authoring
workflow. Its current stage uses Mode A's reference-ship geometry and Canvas
renderer rather than the shared masters, and its flight previews omit cockpits.
The [ShipCAD spec](../specs/shipCAD/spec.md) already calls for placing, moving
and removing production cockpits; the working direction below addresses the
implementation gap and details that remain open, not an absence of all spec
intent.

## Working direction

Agreed 2 December 2026 and moved into the ShipCAD specs: author Aegis, Daehan
and LHI production cockpits in ShipCAD using the Design System masters and
footprints. Show them in the model's interleaved layer order on the stage and
in flight previews, and persist accepted edits through autosave. The existing
[Model spec](../specs/shipCAD/model/spec.md) already describes placed cockpits
and shared layer order; the choices below would give that intent an editing
workflow and settle the consumer migration.

## First deliverable: placing, moving and removing cockpits

What it should let a designer do:

- Choose a manufacturer, add its cockpit, position it on a ship body and remove
  it when no longer wanted, without scaling or rotating the production art.
- Arrange cockpits among meshes, inspect the same composition on the stage and
  at flight scale, and resume the model from autosave.

What exists today:

- [`model-schema.ts`](../../packages/ship-cad/src/lib/model-schema.ts) stores
  `CockpitPart` identity, name, `ship`, `x` and `y` alongside meshes in one
  ordered parts list. Its IDs are `fighter`, `scout` and `wasp`; coordinates
  need only be finite. [`model-validity.ts`](../../packages/ship-cad/src/lib/model-validity.ts)
  applies node position bounds, not cockpit bounds.
- [`selection-model.ts`](../../packages/ship-cad/src/lib/selection-model.ts)
  includes cockpits in layer selection and topmost hit-testing. The Layers pane
  in [`ShipCadEditor.svelte`](../../packages/ship-cad/src/editor/ShipCadEditor.svelte)
  lists, selects and renames layers, with `Add mesh`, `Raise` and `Lower`
  commands. Replacing the selection or Shift-adding a layer on the stage or in
  the list makes it active; the stage shows a noninteractive active-layer
  status. [`mesh-order.ts`](../../packages/ship-cad/src/lib/mesh-order.ts) preserves
  the shared order. [`view.ts`](../../packages/ship-cad/src/lib/view.ts)
  includes cockpit shapes in Fit to model.
- [`cockpit.ts`](../../packages/ship-cad/src/lib/cockpit.ts) derives shapes and
  hits from Mode A reference ships. The stage calls
  [`drawCockpitMaterial`](../../packages/mode-a/src/lib/cockpit-material.ts)
  after translating by the stored position and rotating into game-local axes
  (`ShipCadEditor.svelte`). Reference-ship hull offsets remain in the geometry:
  the artwork is not centred on stored `(x, y)`.
- The editor has no UI to add, move, change or remove a cockpit. It can receive
  initial cockpit parts as props, and
  [`model-state.svelte.ts`](../../packages/ship-cad/src/editor/model-state.svelte.ts)
  accepts them or a restored model, but exposes no cockpit mutation. Model
  commits call the editor's save callback;
  [`draft-storage.ts`](../../packages/ship-cad/src/editor/draft-storage.ts)
  parses and validates the draft on save and restore.
- [`FlightPreview.svelte`](../../packages/ship-cad/src/editor/FlightPreview.svelte)
  draws face groups at `BUILD_FLIGHT_SCALE`; it receives no cockpit parts and
  draws none. The editor passes it face groups, not the ordered parts list.

Agreed 2 December 2026 and moved into the linked ShipCAD specs. The questions
below record the territory considered; the specs govern the decisions:

- **Adding and choosing a manufacturer.** Should adding live in Layers pane
  commands, a dedicated Build tool on the rail, or both? How does the designer
  choose Aegis, Daehan or LHI? Can a placed cockpit's type be swapped later,
  and if so does its name change? Touches [Editor](../specs/shipCAD/editor/spec.md),
  [Layers pane](../specs/shipCAD/editor/mesh-selection/tool-options/spec.md),
  [Selection tools](../specs/shipCAD/selection/tools/spec.md) and
  [Model](../specs/shipCAD/model/spec.md).
- **Positioning and moving.** Should a designer drag directly on the stage,
  and in which mode or tool, or use numeric or slider X and Y controls in Tool
  options, or both? Selecting a cockpit in Select Layer already activates it.
  Should controls act on selected cockpits in Select Layer, or also follow an
  active but unselected cockpit? The [Editor spec](../specs/shipCAD/editor/spec.md#active-editing-layer)
  currently says activating a cockpit exposes no cockpit editing controls.
  Should placement default to the centreline or allow free X/Y? What edit step
  and bounds apply: signed `X_MAX` and `Y_MIN`/`Y_MAX` as for nodes, or
  unconstrained finite coordinates? What happens with multiple selected
  cockpits, or a mixed cockpit and mesh selection? Touches Editor,
  [Layer selection](../specs/shipCAD/editor/mesh-selection/spec.md), Layers
  pane, [Tool options](../specs/shipCAD/editor/tool-options/spec.md), Model and
  [View](../specs/shipCAD/editor/view/spec.md); the View spec currently has a
  fit scenario for a cockpit beyond node ranges.
- **Removing.** A Layers pane button, `Delete`/`Backspace`, or both? Is
  removal cockpit-only or a general layer command? If the active cockpit is
  removed, should the spec use the current [`ShipCadEditor.svelte`](../../packages/ship-cad/src/editor/ShipCadEditor.svelte)
  fallback for an active layer leaving the model—the first mesh, else the first
  cockpit, else none—or activate an adjacent layer? How do selection, focus
  and a mixed selection behave? Touches Editor, Layers pane,
  Layer selection, [Selection](../specs/shipCAD/selection/spec.md) and Model.
- **Defaults on add.** What initial `(x, y)` should a new cockpit have? Should
  it use Add mesh's insertion rule—directly above the topmost selected layer,
  or topmost when nothing is selected—or always be topmost? Should adding
  select the new cockpit, and thus activate it under [Layer selection](../specs/shipCAD/editor/mesh-selection/spec.md),
  as [Add mesh](../specs/shipCAD/editor/mesh-selection/tool-options/spec.md#constraints)
  does, or leave the active layer unchanged? Touches Layers pane, Editor and Model.
- **Migration to the shared catalog.** Should the stored schema change from
  `fighter`/`scout`/`wasp` to `aegis`/`daehan`/`lhi`, and how should older
  drafts be handled? The catalog associates Aegis with XF-1, Daehan with Scout,
  and LHI with Wasp and Fiddler; the current ShipCAD LHI reference is Wasp.
  Should old coordinates be converted to preserve their apparent position when
  changing from reference-ship offsets to a centred stamp, or be interpreted
  anew? How should the SVG masters be prepared for 2D Canvas on the stage and
  in flight previews, with drawing, footprints, hits and bounds aligned? An
  SVG overlay over the entire Canvas would not preserve interleaved order when
  a mesh is raised above a cockpit. Touches Model, Editor, Layer selection,
  View, [Previews](../specs/shipCAD/previews/spec.md), [ShipCAD](../specs/shipCAD/spec.md)
  and the [Design System cockpit spec](../specs/design-system/cockpits/spec.md).
- **Flight previews.** How should the preview receive and draw cockpits and
  mesh groups in shared part order at `BUILD_FLIGHT_SCALE`, including live
  edits and reordering? Touches Previews, Editor and Model.

## Later: the rest of the territory

### SVG master and integration brief

The [ShipCAD spec](../specs/shipCAD/spec.md) describes a standalone SVG master
and Markdown integration brief from the same model. Export modules are not
present in `packages/ship-cad/src/lib/` or `packages/ship-cad/src/editor/`.
The Design System's `toCockpitSvgStamp` supplies scoped definitions and
positioned markup for composing a host SVG
([`index.ts`](../../packages/design-system/src/cockpits/index.ts)).

Open: how should the exporter compose those stamps with meshes in model order,
including repeated cockpit instances, and what cockpit information belongs in
the brief? Touches ShipCAD, Model and the Design System cockpit spec.

### Mode A migration

[`cockpit-material.ts`](../../packages/mode-a/src/lib/cockpit-material.ts)
implements its own reference-ship Canvas artwork, including Fiddler as well as
ShipCAD's three legacy references. The
[Design System cockpit spec](../specs/design-system/cockpits/spec.md) places
consumer migration outside its initial proof of concept.

Open: how should Mode A consume the shared masters and place them in its
`+x`-forward renderer, and how should ship-specific differences be handled?
Touching ShipCAD alone does not migrate the game. Relevant specs include the
Design System cockpit spec and [game render](../specs/game/render/spec.md).

### Broader layer management

The current [`mesh-order.ts`](../../packages/ship-cad/src/lib/mesh-order.ts)
adds meshes, reorders parts and renames them; it has no general layer removal
or duplication operation. The [Model spec](../specs/shipCAD/model/spec.md)
defines identities and mesh ownership that such operations must respect.

Open: if cockpit removal is kept narrow, should removing meshes and duplicating
layers be separate work, and what happens to a mesh's nodes, faces, panels,
selection and active layer? Touches Model, Editor, Layer selection, Layers
pane and Selection.
