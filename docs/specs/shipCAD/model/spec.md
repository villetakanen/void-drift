---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-20T09:14:19Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-20T14:11:38Z"
---

# Model

## Context

The model is the editable document a designer authors in [ShipCAD](../spec.md). It is the source of the ship body: the ship as the game draws it. The model holds what is drawn: meshes, their stamps, placed production cockpits and circles. It adds what only editing needs, such as nodes, mirror twins, panels, identities and order. Everything else in ShipCAD reads or refers to the model. [Selection](../selection/spec.md) refers to its elements, [Panels](../editor/body-shaping/panels/spec.md) refer to its faces, and [Designs](../designs/spec.md) and [SVG export](../export/spec.md) use the document.

Those consumers stay consistent only if they agree on the parts, their identities, their order and what makes a model valid.

## Blueprint

The model carries a format version when serialized; [File format](file-format/spec.md) defines its representation.

| Term | Meaning |
| --- | --- |
| Ship body | The ship as the game draws it: its facets, each with a facet class, and the cockpits and other things drawn into it. The look is fake 3D: a facet's class stands for its virtual angle, and its colour comes from a colour map by class, not from 3D lighting. |
| Model | ShipCAD's editable document that produces the ship body. It adds what only editing needs, such as nodes, mirror twins, panels, identities and order. |
| Mesh | ShipCAD's word for a shape in the model with its own nodes and triangular faces. |
| Layer | A mesh, placed production cockpit or circle in the model's draw order. |

[Mesh stamps](mesh-stamps/spec.md) belong to a host mesh's artwork, not to the model's stack as separate layers.

When the document contains [opaque layer records](file-format/spec.md#compatibility-within-a-major), warn the designer that the editor shows only recognised layers. Exclude opaque records from drawing, bounds, layer controls, selection and editing.

| Part | What it is | Belongs to | Stored facts |
| --- | --- | --- | --- |
| Model | The whole document. It produces one ship body. | — | Its [Light](../editor/light/spec.md) settings, and its meshes, cockpits, circles, nodes, faces and panels, each in order. |
| [Stabilizer pair](../editor/stabilizers/spec.md) | Matched port and starboard outlets independent of artwork layers. | The model. | Placement, aim and firing relationship to the other pairs. |
| Mesh | A shape with its own nodes and triangular faces, such as the wings. It is drawn into the ship body, over or under the other meshes. | The model. | Identity, name, colormap ID and its stamps in draw order. |
| Mesh stamp | Imported artwork drawn on its host's surfaces. | One mesh. | The artwork itself, without an external asset dependency, and its centre in CAD `x`, `y`, rotation and size. |
| Cockpit | A placed production cockpit. It is drawn into the ship body but is not a mesh and has no nodes or faces. A model holds any number of cockpits, including none. | The model. | Identity, name, Design System cockpit ID and centre position `x`, `y`. |
| [Circle](circles/spec.md) | An independently placed filled disc. | The model. | Identity, name, centre, radius, colormap ID and appearance. |
| Node | A vertex of a mesh. | One mesh. | Identity, owning mesh, mirror twin (none for a centreline node), position `x`, `y`, `z`, and an optional edge lock. |
| Face | A triangle spanning three nodes of one mesh. | The same mesh as its nodes. | Identity, owning mesh and its three nodes by identity, in outward `+z` winding. An unlinked face has its own signed shade adjustment. |
| Panel | Faces of one mesh linked to stay in one plane. A flatness rule for editing; the ship body carries no panel. | The model. | A set of face identities and one signed shade adjustment shared by its faces. |

The [active editing layer](../editor/spec.md#active-editing-layer), selection, hover candidate, tool state, reference sketch and its calibration, [Backdrop](../editor/backdrop/spec.md) and [Previews](../previews/spec.md) settings are workspace state, not parts of the model.

Faces are stored and are not regenerated from the nodes by a rule. A stored face keeps its identity whatever later happens to the nodes and faces around it, so a panel's references stay valid.

| Derived fact | Computed from |
| --- | --- |
| A face's vertex positions, normal and side | Its nodes' positions. |
| A face's shade step and colour | The shade step combines the automatic step under the model’s light with the authored surface adjustment. [Light](../editor/light/spec.md#facet-shading) owns the shading rule. The fill is the owning mesh's [colormap token value](../editor/color/spec.md#mesh-colormaps) for that step. |
| A face's mirror twin | The face of the same mesh whose nodes are the twins of its nodes, a centreline node standing for itself. |
| A panel's plane and its twin panel | Its faces and their twins, under [Panels](../editor/body-shaping/panels/spec.md). |
| A node's panels | The panels of the faces it is a vertex of. |
| A mesh stamp's surface alignment | Its saved placement and the host mesh's current surfaces under [Mesh stamps](mesh-stamps/spec.md). |
| Artwork outlines and bounds | The mesh's surviving faces and their nodes' positions, the catalog's bow-up cockpit footprint translated to the stored centre, and the extents of each circle. Nodes that no face uses do not contribute to the artwork. |

Derived facts are not part of the stored model; compute them from the stored facts.

### Edge locks

An edge lock stores two anchor identities in order (`start`, `end`) and a finite slide ratio `t` with `0 < t < 1`. The anchors are distinct nodes of the locked node's mesh, and neither is edge-locked. The lock determines the node's position on the 3D segment: `P = start + t * (end - start)`. A locked node's stored coordinates must match this position within floating-point tolerance; they do not supply a separate position.

An off-centre locked node has a twin locked to the mirrored anchors in the same order and at the same `t`. A centreline anchor stands for itself when mirrored. A centreline locked node has two centreline anchors and stays at `x = 0`. [Body shaping](../editor/body-shaping/spec.md#edge-locked-nodes) owns editing and releasing a lock.

### Stored part validity

| Subject | Rule |
| --- | --- |
| Node coordinates | The model accepts finite node coordinates within Body shaping's ranges and symmetry limits. Edit steps do not restrict stored coordinates: Panel flatness can set off-step heights, releasing an edge lock can leave any axis off-step, and a [mesh transform](../editor/mesh-selection/tool-options/spec.md#mesh-transform) can set off-step plan coordinates. |
| Cockpit ID | A cockpit uses a master ID from the [Design System cockpit catalog](../../design-system/cockpits/spec.md#manufacturer-cockpits). |
| Cockpit coordinates | The stored centre `x`, `y` is in CAD units (`-y` forward, `+x` starboard) and locates the catalog stamp's `(0, 0)` origin. Any finite coordinate on each axis is valid. |
| Colormap ID | [Color](../editor/color/spec.md#mesh-colormaps) defines valid mesh and circle colormap IDs. |

### Constraints

| Rule | Behaviour |
| --- | --- |
| Identity | Meshes, cockpits, circles, nodes and faces each have an identity: an opaque, non-empty string, unique across the whole model whatever the element's kind. It is given when the element is made and never changes or passes to another element. Moving, reshaping, linking and reordering keep it. Nothing reads meaning from its text; owner, mirror twin and a face's nodes are stored facts of their own. It is never an array index or a draw order. |
| How identities are formed | A node's or face's identity is its owning mesh's identity joined to a name unique within that mesh, such as `body/nose`. A new identity never repeats one the model has held. |
| Name | Each mesh, cockpit and circle has a name: a display label of 1 to 32 characters without leading or trailing whitespace. It is not the identity. Nothing refers to an element by its name, names need not be unique, and renaming changes no other fact. The seeded mesh is named `Hull`. The default name for a new mesh in the Layers pane is `Mesh N`, with `N` the smallest whole number from 2 up such that no mesh in the model holds the name `Mesh N`. A cockpit's default name is its master's display name in the [Design System cockpit catalog](../../design-system/cockpits/spec.md#manufacturer-cockpits). A new circle takes the name `Circle N`, using the smallest integer from 1 whose name is unused by another circle. The [Layers pane](../editor/mesh-selection/tool-options/spec.md#renaming) owns renaming. |
| Panels have none | A panel has no identity. It is told from other panels by its faces, and nothing but the model refers to it. |
| Reference | A reference names an element's kind (node, surface or mesh) and its identity. A face is the element of the surface kind. All three layer types are referenced under the mesh kind. |
| Order | The model keeps its meshes, cockpits and circles together in one stable order, and its nodes and its faces each in one. The orders are stored. An edit to an element never moves it in that order, with one exception: the [Layers pane](../editor/mesh-selection/tool-options/spec.md)'s Raise and Lower commands move layers in theirs. Later elements draw over earlier ones, so a cockpit that shows above the meshes comes after them. Selection's traversal, hit-testing's topmost element and Panel flatness's node order all use this order. |
| Stamp order | Draw each mesh's stamps over its faces in the mesh's saved stamp order, later stamps over earlier ones. Draw the stamped mesh as one layer in the model's order. |
| Empty mesh | A mesh can hold no faces, and a node can belong to no face. A model with no faces is valid if it meets the other validity rules. [Remove Face](../editor/remove-face/spec.md) can leave a mesh in this state, and the Layers pane's `Add mesh` command adds a mesh with no nodes and no faces. |
| Mesh order | A mesh's nodes and faces sit together in the model's order, as one run of nodes and one run of faces. The runs come in the order of their meshes, so when a mesh moves in the layer order its runs move with it and the order inside each run stays. [Body shaping](../editor/body-shaping/spec.md) owns the order of the seeded mesh, whose first node is the nose. |
| Validity | In any model: identities are unique; every node and face names a mesh in the model; a face's three nodes are different nodes of its own mesh; a node's mirror twin is a node of the same mesh that names it back; and every [panel](../editor/body-shaping/panels/spec.md) holds two or more faces of one mesh, shares no face with another panel, has its twin panel and is flat. Locks and their positions meet the [Edge locks](#edge-locks) rules. Positions also meet Body shaping's Symmetry, Ranges and Valid shape rules. |

## Scenarios

```gherkin
Feature: Model

  Scenario: Keep identities and order through edits
    Given the seeded model with a face selected and two other faces linked into a panel
    When I move nodes in `x`, `y` and `z` and drag the shoulders
    Then every node, face, mesh and cockpit has the identity it had before
    And the nodes, the faces, and the meshes and cockpits are in the same order
    And the same face is selected and the panel holds the same faces
```
