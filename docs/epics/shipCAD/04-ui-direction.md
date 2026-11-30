---
generated:
  by: anthropic/claude-fable-5-2
  at: "2026-11-29T07:41:53Z"
verified: []
---

# 04 — UI Direction: ShipCAD as a CAD Program

Design input for the [Ship CAD work package](work-package.md). A proposal by the
generating agent, written at the designer's request on 2026-11-29 after a look at
`/lab/ship-cad` at `5dcd0904` plus the uncommitted working tree. Where it differs
from the [ShipCAD spec](../../specs/shipCAD/spec.md), the spec holds.

Mockups: [04-ui-direction-mockups.html](04-ui-direction-mockups.html). Open the
file in a browser; it is self-contained apart from an icon font loaded from a
CDN.

## State of this document

| Item | State |
| --- | --- |
| The designer's brief below | Stated by the designer on 2026-11-29. |
| The two directions and the mockups | Proposal. The designer called the examples "very cool" and asked for them to be filed here; that is not a choice between them. |
| The recommendation for direction A | The generating agent's judgement. Not decided. |
| Spec changes | None made. The ones this would need are listed under [Spec changes this would need](#spec-changes-this-would-need). |

## The designer's brief

- The base functionality of the proof of concept is sound.
- Keep the shared Page header as it is.
- The application below the header should feel like AutoCAD, MicroStation or
  Adobe Illustrator: a design program, even though a very simple one.
- Today it feels like a few odd panes overloaded with text.
- Use Material Design 3 as the stepping stone.

## What makes the current page read as a web page

Observed at 1024 × 768 in the shared preview:

- Two bordered cards, "Hull editor" and "Hull inspector", each with a heading
  and a subtitle, sit on a padded page.
- A page title, "Hull workspace", and a lead paragraph sit above them.
- Four lines of explanatory text surround the canvas: the unit and orientation
  caption, the keyboard hint, the "changes are not saved" note and the preview
  scale captions.
- The canvas is boxed inside its card with padding on every side.
- Inspector values wrap ("14.0 CAD / units") beside their labels.
- The only tool is a drag handle on the shoulder vertex; nothing on screen says
  "tool".

A CAD program has the opposite structure. The drawing fills the window. The
chrome is thin and docked to the edges. Tools are icons. Status text lives in
one bar at the bottom.

## Material Design 3 as the stepping stone

Each CAD convention has an M3 counterpart to build from:

| CAD convention | M3 component to start from | Replaces today's |
| --- | --- | --- |
| Tool palette | Navigation rail: icon buttons, tooltips, one selected state | Nothing yet; the shoulder handle is the only tool |
| Tool settings bar | Small top app bar, contextual to the active tool | The "One square = one CAD unit · bow up · shoulders mirror" caption |
| Docked properties | Standard side sheet with tabs and dense text fields | The "Hull inspector" card with a slider and wrapped values |
| Status bar | Compact bottom app bar with filter chips for snap and grid | The keyboard hint line and "changes are not saved" |
| Panel separation | Tonal surface levels and hairline dividers | Card borders and padding |
| Explanations | Plain tooltips on hover and focus | Subtitles and captions |

M3 supplies the structure and the states. The look stays Void Drift: shared
tokens, the mono UI face, the brand yellow for the active tool and selection.

## Direction A: docked workbench (recommended)

The AutoCAD and MicroStation tradition. Everything is docked; the canvas takes
whatever is left.

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Shared Page header (unchanged)                                       │
├──────────────────────────────────────────────────────────────────────┤
│ Menu bar: File  Edit  View  Hull  Object          document · unsaved │
├──────────────────────────────────────────────────────────────────────┤
│ Tool settings: [tool] X [14.0] Y [0.0]  (Mirror) (Lock axis)   undo  │
├────┬──────────────────────────────────────────────┬──────────────────┤
│ T  │ ruler                                        │ Properties|Layers│
│ o  ├─┬────────────────────────────────────────────┤ Shoulder  [14.0] │
│ o  │r│                                            │ Centreline [0.0] │
│ l  │u│        canvas: grid, centreline,           ├──────────────────┤
│    │l│        hull, vertices, selection           │ Preview          │
│ r  │e│                                            │ [native] [flight]│
│ a  │r│                                            │                  │
│ i  │ │                                            │                  │
│ l  │ │                                            │                  │
├────┴─┴────────────────────────────────────────────┴──────────────────┤
│ Status: x 14.0 y 0.0  (Grid) (Snap 1u) (Sketch)    key hints    400% │
└──────────────────────────────────────────────────────────────────────┘
```

| Region | Holds | Notes |
| --- | --- | --- |
| Menu bar | File, Edit, View, Hull, Object; document name and saved state at the right | The home for export, import and the agent brief. One line high. |
| Tool settings bar | The active tool's name and its options: typed coordinates, Mirror, axis lock; undo and redo | Changes with the tool. Replaces the in-card captions. |
| Tool rail | One icon per tool, a divider, then view tools (measure, pan, zoom) | Starts with the tools that exist. Tooltip names each tool and its key. |
| Canvas | Grid, centreline, hull, vertex handles, selection, a coordinate tag by the active vertex | Edge to edge; no card, no padding. |
| Rulers | Top and left, in CAD units, with a marker tracking the active vertex | Carry the "one square = one CAD unit" information without a sentence. |
| Properties dock | Tabs: Properties, Layers. Label above a typed numeric field with its unit. | The slider can stay as a drag affordance on the field; the number is the primary control. |
| Preview panel | Native and flight scale side by side, each labelled with its scale | Docked under Properties; collapsible. |
| Status bar | Pointer or vertex coordinates, toggle chips for Grid, Snap and Sketch, keyboard hints for the active tool, zoom | The only place for running text. |

Why this direction:

- **It matches the references the designer named.** A docked frame is what makes
  something read as CAD at a glance.
- **It fits the spec.** The root spec asks for the editing stage "beside a
  distinct inspector for hull controls and scale previews". That is the
  properties dock.
- **It scales with the epic.** Layered objects, per-object `Mirror X`, cockpits
  and the reference sketch each get a tool on the rail and a row in Layers
  without rearranging the frame.
- **Precision has a home.** Rulers, typed X and Y, and the coordinate readout
  need fixed edges.

## Direction B: floating artboard

The Illustrator and current canvas-tool tradition. The canvas fills the whole
area below the header; a tool pill, a contextual bar and inspector cards float
over it.

| Region | Holds |
| --- | --- |
| Document chip, top left | Menu button, document name, saved state |
| Tool pill, left | The same tools as the rail |
| Contextual bar, bottom centre | Active tool, typed X and Y, icon toggles for mirror, snap and grid |
| Inspector cards, top right | Hull values; Preview at native and flight scale; each collapsible |
| Zoom pill, bottom right | Zoom out, level, zoom in |

It gives the hull more room and feels more current. Against it: at 1280 CSS px
and up, room is not the constraint; floating cards cover the grid being measured
against; there are no rulers; and the spec's "beside a distinct inspector"
would need rewording.

## Where today's content goes (direction A)

| Today | Becomes |
| --- | --- |
| "Hull workspace" title and lead paragraph | Removed. The Page header names the app; the menu bar names the document. |
| "Working hull · changes are not saved" | Document name and "unsaved" in the menu bar |
| "Hull editor" card heading | Removed |
| "One square = one CAD unit · bow up · shoulders mirror" | Rulers in CAD units; the Mirror chip; a bow marker on the canvas if needed |
| "Shoulder half-width: 14.0 CAD units · arrow keys adjust, Home / End reach limits" | Coordinates and key hints in the status bar |
| "Hull inspector" card | Properties tab in the dock |
| Shoulder half-width and centreline height readouts, slider | Typed numeric fields with a unit suffix |
| Native and flight previews with captions | Preview panel in the dock, side by side |

## Constraints that carry over

- The shared Page header stays as it is, composed from the Design system.
- Viewports of 1280 CSS px and wider only.
- Keyboard operation of the shoulder handle is kept: arrows adjust, Home and
  End reach the limits. Every tool on the rail is reachable and operable by
  keyboard.
- ShipCAD composes Design System primitives through the shared UI boundary. It
  does not import from `apps/web` and does not copy primitives.
- Colours and type come from the shared tokens. The mockups approximate them by
  eye; none of their values are to be copied.
- The mockups are drawn 680 px wide and are tighter than the real layout.
- The tools drawn beyond the shoulder handle are illustrative. The rail starts
  with what exists and grows with the epic.

## Decisions for the designer

1. **Direction.** A, B, or A's frame with elements of B.
2. **Control density.** CAD chrome needs controls about 24–28 px high. The
   Design system's `--control-min-height` is 44 px, sized for touch in play.
   A dense variant for desktop-only authoring tools is a Design system decision,
   not a ShipCAD one.
3. **New primitives.** A tool rail, a status bar, a dense numeric field and a
   tabbed dock do not exist in the Design system. Decide whether they are built
   there for all four developer applications or stay ShipCAD-only.
4. **Menu bar.** Whether the proof of concept needs one before export and import
   exist, or whether the document name moves to the tool settings bar until then.
5. **Icons.** The mockups use the Tabler outline set as a stand-in. The project
   has no icon set decided for tools.

## Spec changes this would need

None are made here. If direction A is taken:

- [ShipCAD root spec](../../specs/shipCAD/spec.md): the "Open the authoring
  workspace" scenario would name the tool rail, the status bar and the docked
  inspector, and say that the stage has no page title or caption text.
- [Body shaping spec](../../specs/shipCAD/editor/body-shaping/spec.md): typed
  numeric entry for the shoulder and centreline values, and the coordinate
  readout.
- Design system specs: the dense control variant and any new shared primitives,
  if decision 2 or 3 goes that way.
