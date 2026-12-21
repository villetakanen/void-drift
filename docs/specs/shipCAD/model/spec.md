---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-21T05:21:01Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-21T05:58:20Z"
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
| Mesh | ShipCAD's word for a shape in the model whose faces each connect three of its nodes. An exposed edge can curve in the drawn footprint. |
| Layer | A mesh, placed production cockpit or circle in the model's draw order. |

[Mesh stamps](mesh-stamps/spec.md) belong to a host mesh's artwork, not to the model's stack as separate layers.

When the document contains [opaque layer records](file-format/spec.md#compatibility-within-a-major), warn the designer that the editor shows only recognised layers. Exclude opaque records from drawing, bounds, layer controls, selection and editing.

| Part | What it is | Belongs to | Stored facts |
| --- | --- | --- | --- |
| Model | The whole document. It produces one ship body. | — | Its [Light](../editor/light/spec.md) settings, and its meshes, cockpits, circles, nodes, faces and panels, each in order. |
| [Stabilizer pair](../editor/stabilizers/spec.md) | Matched port and starboard outlets independent of artwork layers. | The model. | Placement, aim and firing relationship to the other pairs. |
| Mesh | A shape with its own nodes and three-node faces, such as the wings. It is drawn into the ship body, over or under the other meshes. | The model. | Identity, name, colormap ID and its stamps in draw order. |
| Mesh stamp | Imported artwork drawn on its host's surfaces. | One mesh. | The artwork itself, without an external asset dependency, and its centre in CAD `x`, `y`, rotation and size. |
| Cockpit | A placed production cockpit. It is drawn into the ship body but is not a mesh and has no nodes or faces. A model holds any number of cockpits, including none. | The model. | Identity, name, Design System cockpit ID and centre position `x`, `y`. |
| [Circle](circles/spec.md) | An independently placed filled disc. | The model. | Identity, name, centre, radius, colormap ID and appearance. |
| Node | A vertex of a mesh. | One mesh. | Identity, owning mesh, mirror twin (none for a centreline node), position `x`, `y`, `z`, and an optional edge lock. |
| Face | A planar facet defined by three nodes of one mesh. An exposed boundary can follow a quadratic or cubic curve. | The same mesh as its nodes. | Identity, owning mesh and its three nodes by identity, in outward `+z` winding. An unlinked face has its own signed shade adjustment. |
| Curved boundary | A quadratic or cubic side of a face. | The face that owns the exposed edge. | The edge endpoints, the smooth ends and each smooth end’s guide neighbour and reach ratio. |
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
| Artwork outlines and bounds | The mesh's surviving face boundaries, including curve extrema, the catalog's bow-up cockpit footprint translated to the stored centre, and the extents of each circle. Nodes that no face uses do not contribute to the artwork. |

Derived facts are not part of the stored model; compute them from the stored facts.

### Curved boundaries

[Curve Edge](../editor/curve-edge/spec.md) preserves the three defining nodes of the face. Each smooth endpoint S follows the straight guide from its neighbour G in plan. For dimensionless reach r, its adjacent Bézier control point is S + r(S − G) in XY. One smooth end defines a quadratic with a corner at the opposite end. Two smooth ends define a cubic with one control point per end and independent reaches. Each cubic handle may extend at most the XY chord length from its endpoint. If the forward guide rays intersect strictly within that distance from both endpoints, the intersection limits each handle. Parallel or nearly parallel rays use the chord limit. All footprint and validity constraints still apply. At a mirrored centreline corner nose with a nonzero shoulder Y offset from the nose, the control point must lie strictly on the shoulder side of the line through the nose perpendicular to the symmetry axis, including after a reshape. The owning face plane supplies Z along the entire curve. The edge joins two distinct nodes and belongs to exactly one face in its mesh. The stored guide from S to G must be a distinct straight exposed edge of the same mesh. Other exposed edges may meet S. Reach must be finite and positive. Each curved edge has one definition, and its mirror uses the mirrored endpoints, smooth ends and guide neighbours at their respective reaches. A centreline node stands for itself. The guide must remain straight after reflection and have a nonzero component perpendicular to the chord in plan. The actual boundary, including interior extrema in X, Y and face-plane Z, must stay within ±64 WU on each axis. A control point may lie beyond that range. Each face outline must remain simple and the curved footprint obeys the same intra-mesh shared-area rules as a straight face. Missing references, conflicting definitions and unmatched mirrors invalidate the model.

Generated samples are derived artwork geometry and never become editable nodes.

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

  Rule: A curved boundary belongs to its flat facet

    Scenario Outline: Shape the seeded bow at two spine heights
      Given the nose, shoulder and wing tip lie at (0, −24), (14, 0) and (7, 13) WU in plan at Z = 0
      And the spine at the origin in plan has height <height> WU
      When I curve the nose–shoulder edge at the shoulder with 65% reach
      Then the plan control point is (18.55, −8.45) WU and the tangent at the shoulder continues the wing line
      And halfway along the Bézier parameter the boundary has height <midpoint> WU to two decimal places
      And the nodes, face normal, shade and panel flatness stay unchanged

      Examples:
        | height | midpoint |
        | 0      | 0.00     |
        | 5      | −1.69    |

    Scenario: Keep the seeded nose pointed
      Given the seeded bow has its nose at Y = −24 and its shoulder and guide at Y = 0 and 13 WU
      When reach equals 24/13 or exceeds it
      Then the requested geometry is invalid because the control point reaches or passes the transverse line through the nose

    Scenario: Preserve the tangent through a reshape
      Given the shoulder follows the wing tip with proportional reach
      When I move the wing tip to another valid position
      Then the curve follows the new wing direction at the same reach ratio
      When I move another adjoining neighbour with the endpoints and chosen guide fixed
      Then the curve retains its shape
      When I uniformly scale the mesh
      Then the bow scales with the wing and retains its proportions

    Scenario Outline: Limit Both Smooth handles in plan
      Given a cubic with a 10 WU XY chord and otherwise valid geometry
      When the forward rays from the endpoints along their guide continuations have <intersection>
      Then the maximum XY distances from each endpoint to its control point are <limits> respectively
      And a handle at its limit is valid and a handle beyond it is invalid

      Examples:
        | intersection                                            | limits       |
        | a crossing 6 and 8 WU from their respective endpoints   | 6 and 8 WU   |
        | a crossing 6 and 11 WU from their respective endpoints  | 10 and 10 WU |
        | a crossing 10 and 10 WU from their respective endpoints | 10 and 10 WU |
        | a crossing only behind one endpoint on the guide lines  | 10 and 10 WU |
        | parallel or nearly parallel directions                  | 10 and 10 WU |

    Scenario: Move either guide of a cubic
      Given a Both Smooth edge with a straight guide at each end
      When I move one selected guide neighbour to a valid position with the other defining nodes fixed
      Then its control point follows the new continuation at the stored reach ratio
      And the opposite control point stays fixed and the mirror follows the edited cubic

    Scenario: Preserve surviving curve dependencies through topology edits
      Given a curved boundary depends on its owner, endpoints and straight exposed guide
      When Split Edge, Add Face, Remove Face or Straighten would invalidate a surviving curve or produce an invalid footprint on either side
      Then the entire edit is refused with the reason and both sides retain their geometry
      When Split Edge replaces the owner while preserving its curved edge intact
      Then the replacement face inherits the boundary definition if both sides remain valid, otherwise the split is refused
      When I deliberately delete the entire owner and its mirror with no surviving dependency and the resulting mesh is valid
      Then their curve definitions are removed with them

    Scenario: Clamp a node reshaping a curved face
      Given a node edit changes the curved footprint
      When dragging the node reaches a geometry limit on either side
      Then normal node clamping includes the curved boundaries and preserves their definitions

    Scenario: Use the curved face throughout the artwork
      Given a curved edge encloses area outside its chord and a mesh stamp crosses it
      When I pick the face inside that added area and inspect its artwork
      Then the added area selects the owning surface
      And the stage, flight previews and SVG show the stamp clipped at the curved boundary
      And artwork bounds include the full bulge
```
