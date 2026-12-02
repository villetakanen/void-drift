# Color chooser in ShipCAD

Open planning document, started 2 December 2026. It maps the territory for
choosing artwork colormaps in ShipCAD and settles nothing unless a point is
marked agreed with a date.

## Where this started

The [ShipCAD epic draft](../epics/shipCAD/README.md) and its
[lighting and colormaps draft](../epics/shipCAD/02-lighting-and-colormaps.md)
propose three CAD-only 11-step perceptual LCH colormaps (`0` brightest to `10`
darkest), anchored to existing Void Drift artwork:

| Colormap | Role | Draft LCH range (`0` → `10`) |
| --- | --- | --- |
| `ship` | Hull whites and cyan-slates (`FIGHTER.facets`) | `lch(93.0% 15.5 191.0)` → `lch(28.0% 19.4 254.0)` |
| `weapon` | Gunmetal blacks (`ion-cannon-art.ts`, `drone-art.ts`) | `lch(44.0% 5.5 261.0)` → `lch(7.5% 4.0 258.0)` |
| `equipment` | Chartreuse yellows (`utility-art.ts`, `potential-well-art.ts`) | `lch(92.0% 84.0 104.0)` → `lch(32.0% 34.0 104.0)` |

The [workspace draft](../epics/shipCAD/03-svg-and-agent-brief.md) places a
per-object colormap selector in the object stack, with automatic shading
quantized strictly into the 11 steps and no manual per-triangle overrides.

Today's specs and code implement only the single `ship` ramp:

- [ShipCAD](../specs/shipCAD/spec.md) states that CAD logic owns artwork
  colormaps, game code never imports ShipCAD colormap tables, and ShipCAD
  shades faces automatically rather than asking the designer to paint each
  face.
- [Model](../specs/shipCAD/model/spec.md) derives each face's shade step and
  colour from geometry and "the colour map", and stores only identity, name
  and stamps on a `Mesh`.
- [Body shaping](../specs/shipCAD/editor/body-shaping/spec.md) fixes shading
  to the 11-step `ship` LCH ramp from the surface normal against the fixed
  upper-left light, with no manual per-face overrides.
- [Layers pane](../specs/shipCAD/editor/mesh-selection/tool-options/spec.md)
  holds layer commands, the layer list, `Artwork` (mesh stamps), `Cockpit`
  options and `Mesh` transforms (`Scale` and `Move Y`), with no colormap
  control. In [`ShipCadEditor.svelte`](../../packages/ship-cad/src/editor/ShipCadEditor.svelte),
  all of those live inside one `Tool options` side sheet above `Backdrop`:
  five command buttons, the layer list, up to eight `Artwork` stamp controls,
  six `Cockpit` controls (`SegmentedControl` + `X`/`Y`) and two `Mesh`
  transforms (`Scale`/`Move Y`)—over 20 controls stacked in one pane, with
  inapplicable sections rendered disabled rather than hidden. Adding a color
  chooser to that pane as it stands would worsen an already overloaded layout.

## Working direction

Where the conversation leans, not yet in specs:

- Keep **pure automatic normal-based shading into 11 discrete LCH steps**; the
  designer chooses a material colormap rather than painting individual faces.
- Keep all colormap tables **strictly inside `packages/ship-cad`** so
  `packages/mode-a` stays isolated; exported SVGs carry resolved `lch(...)`
  fills in their geometry and the chosen colormap ID in `<metadata>`.
- **Do not add the color chooser onto the current overcrowded `Layers` pane.**
  Untangling layer management from layer-specific properties (`Mesh`,
  `Cockpit`, `Artwork`, `Backdrop`) is part of deciding where the color
  chooser belongs.

## First deliverable: choosing a colormap for a mesh

What it should let a designer do:

- Pick a colormap (`ship`, `weapon`, `equipment`, or whatever set we settle
  on) for one or more selected meshes—for example, a `ship` hull, a `weapon`
  gunmetal spine frame and `equipment` yellow pods on the same ship.
- See the stage, all four flight previews (`1×`–`8×`) and the exported SVG
  master update live with the chosen ramp's 11 shades.
- Resume the chosen colormaps from `localStorage` autosave without rejecting
  existing drafts saved before colormaps existed.

What exists today:

- [`colormaps.ts`](../../packages/ship-cad/src/lib/colormaps.ts) exports only
  `shipColors` (the 11-step `ship` ramp). `weapon` and `equipment` are not in
  code.
- [`model-schema.ts`](../../packages/ship-cad/src/lib/model-schema.ts) defines
  `meshPartSchema` with `kind`, `id`, `name` and optional `stamps`, and
  `modelFaceSchema` with `id`, `mesh` and `nodes`. Neither stores a colormap.
  `modelSchema` already uses a preprocess step (`nameUnnamedParts`) to fill
  missing names on older drafts.
- [`model.ts`](../../packages/ship-cad/src/lib/model.ts) computes `shade` and
  `color` in `shadeOfNormal`, always indexing `shipColors[shade]`, and types
  `ResolvedFace["color"]` as `(typeof shipColors)[number]`.
- [`ShipCadEditor.svelte`](../../packages/ship-cad/src/editor/ShipCadEditor.svelte),
  [`FlightPreview.svelte`](../../packages/ship-cad/src/editor/FlightPreview.svelte)
  and [`svg-master.ts`](../../packages/ship-cad/src/lib/svg-master.ts) all
  read `face.color` (or `group[0].color`) from `resolveFaces(model)` and never
  reference `shipColors` directly. Changing how `resolveFaces` maps a face's
  shade step to a colour updates the stage, all four previews and SVG export
  together.
- [`SideSheetDock.svelte`](../../packages/design-system/src/SideSheetDock.svelte)
  (specced in [Side sheet](../specs/design-system/side-sheet/spec.md)) already
  supports multiple independently collapsible right-docked sheets sharing one
  narrow restore toolbar, though `ShipCadEditor.svelte` currently passes only
  a single `tool-options` sheet.
- [`ShipCadEditor.svelte`](../../packages/ship-cad/src/editor/ShipCadEditor.svelte)
  already has a working multi-selection pattern for `Cockpit` in the Layers
  pane using [`SegmentedControl`](../../packages/design-system/src/SegmentedControl.svelte)
  with `wrap`, `stretch`, `disabledOptions` and a `Mixed` label when selected
  cockpits disagree.

## Options and open questions to discuss before speccing

### 1. Granularity: mesh-level vs. face-level

| Option | Model change | Pros | Trade-offs |
| --- | --- | --- | --- |
| **Per-mesh colormap** (epic draft) | `colormap` on `meshPartSchema`, default `"ship"`. | Matches ShipCAD's layered-mesh model; panels stay uniform (`fillGroups` needs no change); zero per-triangle paint management. | Two-tone trim on one surface requires a second mesh layer above it. |
| **Per-face or per-panel colormap** | Optional `colormap` on `modelFaceSchema` (or override over mesh default). | Allows accent stripes or dark trim inside one contiguous mesh without overlapping layers. | Complicates panel linking (faces with different colormaps in one panel), `fillGroups` (must split by colour), mirror twins (must twins share a colormap?) and `Surface options` UI. |
| **Per-mesh first, per-face later** | Start with `colormap` on `meshPartSchema`. | Ships the core multi-material workflow cleanly; leaves face override open if layered meshes prove too rigid in practice. | Minor schema addition later if overrides are ever needed. |

Open: do we want per-mesh colormaps only, or per-face overrides too? Touches
[Model](../specs/shipCAD/model/spec.md),
[Body shaping](../specs/shipCAD/editor/body-shaping/spec.md),
[Layers pane](../specs/shipCAD/editor/mesh-selection/tool-options/spec.md) and
(if per-face) [Surface options](../specs/shipCAD/editor/surface-selection/tool-options/spec.md)
and [Panels](../specs/shipCAD/editor/body-shaping/panels/spec.md).

### 2. Palette catalog: fixed presets vs. custom ramps

| Option | What the designer picks | Pros | Trade-offs |
| --- | --- | --- | --- |
| **Three fixed presets** (`ship`, `weapon`, `equipment`) | One of the three 11-step LCH ramps from `02-lighting-and-colormaps.md`. | Enforces Void Drift's fleet and equipment colour language; simple schema (`z.enum`); zero gamut or contrast hazards. | Cannot express faction-specific hull tints or extra trim colours without adding new presets in code. |
| **Expanded preset catalog** | More curated 11-step LCH ramps (e.g. hull variants or accent trims) in `colormaps.ts`. | Keeps curated visual consistency while supporting more ship families. | Needs art direction to author and calibrate each ramp. |
| **Parametric / custom LCH ramp** | A base hue/chroma/lightness (or preset + tint) that generates 11 steps. | Unrestricted experimentation for new factions and enemies. | Needs sRGB gamut clamping, dark-sky readability rules, richer schema and a custom picker UI. |

Open: start with the three draft presets (`ship`, `weapon`, `equipment`), or
include additional presets or custom LCH controls? Touches
[Body shaping](../specs/shipCAD/editor/body-shaping/spec.md) and
[Model](../specs/shipCAD/model/spec.md).

### 3. UI placement: untangling `Tool options` and placing the chooser

Today's `Select Layer` pane mixes four different jobs in one scrolling column
(layer stack management, mesh stamps, cockpit placement, and mesh transforms)
and keeps disabled sections visible even when they do not apply to the
selection. Before placing a color chooser, we need to decide how ShipCAD
separates those concerns:

| Placement / structure | How it works | Pros | Trade-offs |
| --- | --- | --- | --- |
| **Separate docked `SideSheet`s in `SideSheetDock`** | Split the single `Tool options` sheet into focused right-docked sheets—for example, `Layers` (stack list + add/reorder/remove) and `Inspector` / `Tool options` (or a dedicated `Material` / `Appearance` sheet). Each collapses independently to the shared restore toolbar already built into [`SideSheetDock`](../../packages/design-system/src/SideSheetDock.svelte). | Uses existing Design System multi-sheet support; keeps the layer stack and material chooser reachable across tools without switching to `Select Layer`; cuts each sheet down to one clear job. | Two expanded sheets take more horizontal width than one (though 1280px+ viewports have room and either sheet collapses). |
| **Selection-contextual inspector (hide inapplicable sections)** | Replace the always-rendered disabled `Artwork` / `Cockpit` / `Mesh` pile with a contextual properties area that shows only controls for the selected kind: `Mesh` properties (including `Colormap`, `Scale`, `Move Y`, `Artwork`) when meshes are selected, `Cockpit` properties when cockpits are selected, and an empty/mixed message otherwise. | Immediately removes the dead disabled controls; works either inside a split `Inspector` sheet or inside a cleaned-up single sheet. | Changes the current [Tool options](../specs/shipCAD/editor/tool-options/spec.md) rule that keeps disabled controls visible in place; still needs a home for `Layers` if we want it outside `Select Layer`. |
| **Tabbed sections (`Tabs`)** | Group the right sheet into sibling tabs using [`Tabs`](../../packages/design-system/src/Tabs.svelte) (e.g. `Layers`, `Mesh` / `Material`, `Artwork`, `Backdrop`). | Keeps one docked column width while ending the 20+ control scroll wall. | Hides other tabs until clicked; [Choice controls](../specs/design-system/choices/spec.md) reserves `Tabs` for sibling workspaces rather than parameters, so this needs a Design System fit check. |
| **Dedicated `Material` / `Paint` tool on the left rail** | Add a tool to the left rail whose `Tool options` pane holds only the colormap chooser (and applies by clicking a mesh or face on the stage, or to the active selection). | Keeps `Tool options` minimal per tool (one tool, one small pane); matches CAD/illustration paint-bucket workflows. | Adds another rail tool and shortcut; forces a mode switch just to inspect or change a mesh's colormap. |
| **Compact popover / swatch chip on the layer row** | Show each mesh's swatch (e.g. step `5`) on its row in the `Layers` list; clicking the swatch opens a compact inline/popover ramp picker rather than adding another section below the list. | Zero vertical bloat in the sheet; material is directly attached to the layer it colours. | Introduces a popover pattern ShipCAD does not currently use and needs keyboard/focus rules inside a listbox row. |

Open: which structural fix do we want for `Tool options`—splitting into
multiple `SideSheetDock` sheets, making properties contextual to the selected
layer kind, adding a dedicated rail tool, or attaching a swatch picker to
layer rows—and should that cleanup land as a prerequisite or together with the
color chooser? Touches [Side sheet](../specs/design-system/side-sheet/spec.md),
[Tool options](../specs/shipCAD/editor/tool-options/spec.md),
[Layers pane](../specs/shipCAD/editor/mesh-selection/tool-options/spec.md),
[Editor](../specs/shipCAD/editor/spec.md) and (if a new tool)
[Selection tools](../specs/shipCAD/selection/tools/spec.md).

### 4. Control design and interaction

| Control | Design System status | Pros | Trade-offs |
| --- | --- | --- | --- |
| **`SegmentedControl` with swatch suffix** | Exists in [`SegmentedControl.svelte`](../../packages/design-system/src/SegmentedControl.svelte); already used for `Cockpit` in the same pane. Supports `optionSuffix` for a colour chip or mini ramp strip. | Zero new primitive; native radio semantics, keyboard navigation, `wrap` and `Mixed` pattern already specced in [Choice controls](../specs/design-system/choices/spec.md). | Tight if the catalog grows past 4–6 ramps or needs a full 11-step preview per option. |
| **Swatch / ramp-strip radio group** | New domain-free primitive in `packages/ship-cad/src/ui/` (promotable to `@void-drift/design-system`). | Shows the full bright-to-dark 11-step ramp beside each name so the designer sees highlights and shadows before clicking; scales cleanly to more presets. | New component to spec, style and test. |
| **Native `<select>`** | Native element (used today for `Stamp` selection in `ShipCadEditor.svelte`). | Minimal vertical space; scales to any list length. | Cannot show colour swatches in native options; hides choices until opened. |

Interaction details to settle:

- **Empty meshes:** `Scale` and `Move Y` stay disabled when a selected mesh
  has no nodes. Should the colormap chooser stay **enabled** for any non-empty
  mesh-only selection, including an empty mesh, so a designer can run
  `Add mesh`, pick `Weapon`, and immediately draw faces in gunmetal?
- **Mixed selection:** Matching `Cockpit` in
  [Layers pane](../specs/shipCAD/editor/mesh-selection/tool-options/spec.md#cockpit-options):
  disable the control when nothing is selected or when a cockpit is in the
  selection; when multiple meshes with different colormaps are selected, show
  `Mixed` with no option checked, and apply the chosen colormap to all
  selected meshes on click or arrow selection.
- **Default on `Add mesh`:** Should a new mesh always start as `ship`, or
  inherit the active/selected mesh's colormap?
- **Draft migration:** Should `modelSchema` default a missing `colormap` field
  to `"ship"` (matching how `nameUnnamedParts` upgrades drafts without names),
  so existing browser drafts and exported SVGs stay valid?

Touches [Model](../specs/shipCAD/model/spec.md),
[Layers pane](../specs/shipCAD/editor/mesh-selection/tool-options/spec.md),
[Choice controls](../specs/design-system/choices/spec.md) and
[SVG export](../specs/shipCAD/export/spec.md).

### 5. Export and metadata

[`svg-master.ts`](../../packages/ship-cad/src/lib/svg-master.ts) already writes
each fill group's resolved `group[0].color` into `<path fill="...">` and
embeds the canonical `Model` JSON in `<metadata id="shipcad-model">`. Adding
`colormap` to `meshPartSchema` therefore carries through to both the visible
SVG artwork and the lossless metadata automatically.

Open: should `svg-master.ts` keep its current flat `<path>` output per mesh,
or wrap each mesh's paths in `<g data-colormap="...">` as sketched in
[`03-svg-and-agent-brief.md`](../epics/shipCAD/03-svg-and-agent-brief.md)?
Touches [SVG export](../specs/shipCAD/export/spec.md).

## Later: the rest of the territory

### Calibrating the LCH ramps and shading curve

[`02-lighting-and-colormaps.md`](../epics/shipCAD/02-lighting-and-colormaps.md)
notes that the 33 draft LCH values await visual calibration at `1×` and
`0.65×` against the dark void and Practice sky. It also proposes a `z`-height
elevation bias term in the shading formula, whereas the verified
[Body shaping spec](../specs/shipCAD/editor/body-shaping/spec.md) explicitly
rules out multi-term height bias ("A flat face at `z = 0` uses step `5`; no
intermediate colors, manual per-face overrides, light rotation or complex
multi-term scoring constants").

Open: once `weapon` and `equipment` are viewable in ShipCAD's stage and flight
previews, do their 11-step ramps need tuning against the Practice sky, and
does normal-only shading stay the rule? Touches
[Body shaping](../specs/shipCAD/editor/body-shaping/spec.md) and
[Previews](../specs/shipCAD/previews/spec.md).

### Markdown integration brief

The [ShipCAD spec](../specs/shipCAD/spec.md) and
[`03-svg-and-agent-brief.md`](../epics/shipCAD/03-svg-and-agent-brief.md)
describe exporting a paired Markdown brief with resolved `lch(...)` fills so
`packages/mode-a` never imports `packages/ship-cad`. Brief export is not yet
implemented; when built, it can read `ResolvedFace["color"]` directly.

### Promoting a colour chooser to the Design System

If ShipCAD builds a swatch or ramp-strip chooser in `packages/ship-cad/src/ui/`
with only Svelte 5 Runes and `@void-drift/design-system` tokens, it can later
promote to `@void-drift/design-system` if other Lab tools need palette
selection.
