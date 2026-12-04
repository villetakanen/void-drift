---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-04T05:02:57Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-04T05:08:55Z"
---

# Model

## Context

The model is the editable document a designer authors in [ShipCAD](../spec.md). It is the source of the ship body: the ship as the game draws it. The model holds what is drawn: meshes, their stamps and placed production cockpits. It adds what only editing needs, such as nodes, mirror twins, panels, identities and order. Everything else in ShipCAD reads or refers to the model. [Selection](../selection/spec.md) refers to its elements, [Panels](../editor/body-shaping/panels/spec.md) refer to its faces, workspace autosave saves and restores it, and the [SVG master](../export/spec.md) and the Markdown integration brief are exported from it.

Those consumers stay consistent only if they agree on what the parts are, how a part is told from another, in what order the parts come and which facts are saved. This spec is that one definition. The editing rules stay with the specs that own them.

## Blueprint

| Term | Meaning |
| --- | --- |
| Ship body | The ship as the game draws it: its facets, each with a facet class, and the cockpits and other things drawn into it. The look is fake 3D: a facet's class stands for its virtual angle, and its colour comes from a colour map by class, not from 3D lighting. |
| Model | ShipCAD's editable document that produces the ship body. It adds what only editing needs, such as nodes, mirror twins, panels, identities and order. |
| Mesh | ShipCAD's word for a shape in the model with its own nodes and triangular faces. |
| Layer | A mesh or a placed production cockpit in the model's draw order. A cockpit is not a mesh. |

[Mesh stamps](mesh-stamps/spec.md) belong to a host mesh's artwork, not to the model's stack as separate layers.

The model holds these parts.

| Part | What it is | Belongs to | Stored facts |
| --- | --- | --- | --- |
| Model | The whole document. It produces one ship body. | The workspace, which holds one. | Its meshes, cockpits, nodes, faces and panels, each in order. |
| Mesh | A shape with its own nodes and triangular faces, such as the wings. It is drawn into the ship body, over or under the other meshes. | The model. | Identity, name, colormap ID and its stamps in draw order. |
| Mesh stamp | Imported artwork drawn on its host's surfaces. | One mesh. | The artwork itself, without an external asset dependency, and its centre in CAD `x`, `y`, rotation and size. |
| Cockpit | A placed production cockpit. It is drawn into the ship body but is not a mesh and has no nodes or faces. A model holds any number of cockpits, including none. | The model. | Identity, name, Design System cockpit ID and centre position `x`, `y`. |
| Node | A vertex of a mesh. | One mesh. | Identity, owning mesh, mirror twin (none for a centreline node), position `x`, `y`, `z`, and an optional edge lock. |
| Face | A triangle spanning three nodes of one mesh. | The same mesh as its nodes. | Identity, owning mesh and its three nodes by identity, in outward `+z` winding. |
| Panel | Faces of one mesh linked to stay in one plane. A flatness rule for editing; the ship body carries no panel. | The model. | The identities of its faces. |

Selection, the hover candidate, the reference sketch and its calibration, the [Backdrop](../editor/backdrop/spec.md) and the [Previews](../previews/spec.md) settings are workspace state, not parts of the model.

Faces are stored and are not regenerated from the nodes by a rule. A stored face keeps its identity whatever later happens to the nodes and faces around it, so a panel's references stay valid.

| Derived fact | Computed from |
| --- | --- |
| A face's vertex positions, normal and side | Its nodes' positions. |
| A face's shade step and colour | The shade step is the face's facet class under ShipCAD's fixed light. [Body shaping](../editor/body-shaping/spec.md) owns the shading rule. The fill is the owning mesh's [colormap token value](#mesh-colormaps) for that step. |
| A face's mirror twin | The face of the same mesh whose nodes are the twins of its nodes, a centreline node standing for itself. |
| A panel's plane and its twin panel | Its faces and their twins, under [Panels](../editor/body-shaping/panels/spec.md). |
| A node's panels | The panels of the faces it is a vertex of. |
| A mesh stamp's surface alignment | Its saved placement and the host mesh's current surfaces under [Mesh stamps](mesh-stamps/spec.md). |
| Artwork outlines and bounds | The mesh's surviving faces and their nodes' positions, and the catalog's bow-up cockpit footprint translated to the stored centre. Nodes that no face uses do not contribute to the artwork. |

Derived facts are never saved; they are recomputed from the stored facts.

### Mesh colormaps

Each mesh has one ShipCAD colormap ID. [Color](../editor/color/spec.md) sets it for the whole mesh; faces and panels have no overrides. Colormaps affect mesh face fills, not cockpit or stamp artwork.

ShipCAD owns the IDs, display names, catalog order and mapping to shade tokens. The [Design System facet shade ramps](../../design-system/facet-shade-ramps/spec.md) own the designer-authored CSS values. ShipCAD uses the [token declarations](../../../../packages/design-system/src/styles/facet-shade-ramps.css) as its sole source of shade values, not an independently authored palette. The model stores only the colormap ID, not token names or resolved values.

| ID | Name | Artwork | Design System token prefix |
| --- | --- | --- | --- |
| `ship` | Ship | Hull whites and cyan-slates. | `--facet-ship-` |
| `weapon` | Weapon | Gunmetal blacks. | `--facet-weapon-` |
| `equipment` | Equipment | Chartreuse yellows. | `--facet-equipment-` |
| `adv-mk2` | ADVmk.2 | Oxidized verdigris ablative ceramic armor. | `--facet-adv-mk2-` |

Append the stop label for the face's shade step to the prefix. ShipCAD steps `0` through `10` run brightest to darkest, so they map to `95`, `80`, `70`, `60`, `50`, `40`, `30`, `20`, `10`, `05`, `01`, respectively. Flat faces use step `5`, stop `40`.

The seeded Hull and each new mesh start with `ship`, regardless of the active or selected layer's colormap.

### Edge locks

An edge lock stores two anchor identities in order (`start`, `end`) and a finite slide ratio `t` with `0 < t < 1`. The anchors are distinct nodes of the locked node's mesh, and neither is edge-locked. The lock determines the node's position on the 3D segment: `P = start + t * (end - start)`. A locked node's stored coordinates must match this position within floating-point tolerance; they do not supply a separate position.

An off-centre locked node has a twin locked to the mirrored anchors in the same order and at the same `t`. A centreline anchor stands for itself when mirrored. A centreline locked node has two centreline anchors and stays at `x = 0`. [Body shaping](../editor/body-shaping/spec.md#edge-locked-nodes) owns editing and releasing a lock.

### Architecture

The Zod schemas in [`packages/ship-cad/src/lib/model-schema.ts`](../../../../packages/ship-cad/src/lib/model-schema.ts) are the source of truth for the model's exact shape, as part of ShipCAD's [CAD logic](../spec.md#architecture). This spec fixes what that shape must be able to say.

| Subject | The schema's shape |
| --- | --- |
| Saved shape | Workspace autosave holds the model in this shape and restores it through the same schema. ShipCAD does not read back the Markdown integration brief. |
| Stored facts only | The saved shape holds the stored facts in the parts table and no derived fact. |
| Panels | The model holds its panels, each a set of two or more face identities. |
| Node coordinates | The model accepts finite node coordinates within Body shaping's ranges and symmetry limits. Edit steps do not restrict stored coordinates: Panel flatness can set off-step heights, releasing an edge lock can leave any axis off-step, and a [mesh transform](../editor/mesh-selection/tool-options/spec.md#mesh-transform) can set off-step plan coordinates. Restore coordinates without snapping. |
| Cockpit ID | Accept only master IDs in the [Design System cockpit catalog](../../design-system/cockpits/spec.md#manufacturer-cockpits). Legacy ship keys `fighter`, `scout` and `wasp` fail the model schema; reject those drafts under ShipCAD's [Opening model](../spec.md#constraints) rule. |
| Cockpit coordinates | The stored centre `x`, `y` is in CAD units (`-y` forward, `+x` starboard) and locates the catalog stamp's `(0, 0)` origin. Accept any finite coordinate on each axis and restore it without snapping or clamping. |
| Names | The schema accepts a mesh or cockpit saved without a name. Restore names such parts in the model's order: the model's first mesh takes `Hull`, any other mesh takes the default name of a new mesh at that point, and a cockpit takes its default name. A saved name that breaks the Name rule fails the schema. |
| Colormap ID | Accept only the [catalog IDs](#mesh-colormaps). Restore a mesh saved without a colormap as `ship`; an explicit unknown ID fails the schema. |
| Restore | A restore from autosave parses the saved shape, applies the Validity rule below and redraws from the result. |

### Constraints

| Rule | Behaviour |
| --- | --- |
| Identity | Meshes, cockpits, nodes and faces each have an identity: an opaque, non-empty string, unique across the whole model whatever the element's kind. It is given when the element is made and never changes or passes to another element. Moving, reshaping, linking, reordering, saving and restoring keep it. Nothing reads meaning from its text; owner, mirror twin and a face's nodes are stored facts of their own. It is never an array index or a draw order. |
| How identities are formed | A node's or face's identity is its owning mesh's identity joined to a name unique within that mesh, such as `body/nose`. A new identity never repeats one the model has held. |
| Name | Each mesh and cockpit has a name: a display label of 1 to 32 characters without leading or trailing whitespace. It is not the identity. Nothing refers to an element by its name, names need not be unique, and renaming changes no other fact. The seeded mesh is named `Hull`. A new mesh is named `Mesh N`, with `N` the smallest whole number from 2 up such that no mesh in the model holds the name `Mesh N`. A cockpit's default name is its master's display name in the [Design System cockpit catalog](../../design-system/cockpits/spec.md#manufacturer-cockpits). The [Layers pane](../editor/mesh-selection/tool-options/spec.md#renaming) owns renaming. |
| Panels have none | A panel has no identity. It is told from other panels by its faces, and nothing but the model refers to it. |
| Reference | A reference names an element's kind (node, surface or mesh) and its identity. A face is the element of the surface kind. Meshes and cockpits are both referenced under the mesh kind. |
| Order | The model keeps its meshes and cockpits together in one stable order, and its nodes and its faces each in one. The orders are stored. An edit to an element never moves it in that order, with one exception: the [Layers pane](../editor/mesh-selection/tool-options/spec.md)'s Raise and Lower commands move meshes and cockpits in theirs. Later elements draw over earlier ones, so a cockpit that shows above the meshes comes after them. Selection's traversal, hit-testing's topmost element and Panel flatness's node order all use this order. |
| Stamp order | Draw each mesh's stamps over its faces in the mesh's saved stamp order, later stamps over earlier ones. Draw the stamped mesh as one layer in the model's order. |
| Empty mesh | A mesh can hold no faces, and a node can belong to no face. A model with no faces is valid if it meets the other validity rules. [Remove Face](../editor/remove-face/spec.md) can leave a mesh in this state, and the Layers pane's `Add mesh` command adds a mesh with no nodes and no faces. |
| Mesh order | A mesh's nodes and faces sit together in the model's order, as one run of nodes and one run of faces. The runs come in the order of their meshes, so when a mesh moves in the mesh-and-cockpit order its runs move with it and the order inside each run stays. [Body shaping](../editor/body-shaping/spec.md) owns the order of the seeded mesh, whose first node is the nose. |
| Validity | In any model: identities are unique; every node and face names a mesh in the model; a face's three nodes are different nodes of its own mesh; a node's mirror twin is a node of the same mesh that names it back; and every [panel](../editor/body-shaping/panels/spec.md) holds two or more faces of one mesh, shares no face with another panel, has its twin panel and is flat. Locks and their positions meet the [Edge locks](#edge-locks) rules. Positions also meet Body shaping's Symmetry, Ranges and Valid shape rules. A model that breaks any of these is not restored. |

## Scenarios

```gherkin
Feature: Model

  Scenario: Keep identities and order through edits
    Given the seeded model with a face selected and two other faces linked into a panel
    When I move nodes in `x`, `y` and `z` and drag the shoulders
    Then every node, face, mesh and cockpit has the identity it had before
    And the nodes, the faces, and the meshes and cockpits are in the same order
    And the same face is selected and the panel holds the same faces

  Scenario: Restore the same model from autosave
    Given a draft with moved nodes, a panel and two placed cockpits has autosaved
    When I reload ShipCAD in the same browser
    Then the model has the same meshes, cockpits, nodes, faces and panels with the same identities and names in the same order
    And the nose is still the model's first node
    And each face's shade step, each face's mirror twin and each panel's twin panel are computed from the restored nodes, faces and panels

  Scenario: Restore a draft saved without names
    Given a saved draft holds one mesh and an `lhi` cockpit, neither with a name, and is otherwise valid
    When I reopen ShipCAD
    Then the draft is restored with the mesh named Hull and the cockpit named LHI cockpit
    And every identity, position and order is as saved

  Scenario: Restore a legacy mesh alongside an explicit colormap
    Given an otherwise valid saved draft has a mesh with colormap `weapon` followed by a mesh saved without a colormap
    When I reopen ShipCAD and inspect the meshes in Color
    Then the first mesh uses `weapon` and the second uses `ship`

  Scenario Outline: Resolve shade steps against the Design System ramp
    Given a saved draft has a Weapon mesh with a face whose geometry yields shade step <step>
    When I reopen the draft in ShipCAD
    Then the stage and visible flight previews use the value of `<token>` for that face
    And the mesh still stores `weapon` as its colormap ID

    Examples:
      | step | token             |
      | 0    | --facet-weapon-95 |
      | 5    | --facet-weapon-40 |
      | 10   | --facet-weapon-01 |

  Scenario: Start a new mesh without inheriting color
    Given Select Layer is active with a mesh using `weapon` selected
    When I choose Add mesh and then activate Color
    Then the new empty mesh is selected and Ship is checked
    And the original mesh still uses `weapon`

  Scenario: Reject an explicit unknown colormap ID
    Given an otherwise valid saved draft has a mesh with colormap `custom`
    When I reopen ShipCAD
    Then ShipCAD rejects the draft under the model schema instead of substituting `ship`

  Scenario: Restore both Aegis masters without substituting either
    Given an otherwise valid saved draft has an `aegis` cockpit named `Aegis cockpit` and an unnamed `aegis-advance-mk2` cockpit
    When I reopen ShipCAD
    Then both layers keep their saved master IDs and show their respective artwork
    And their layer names are `Aegis cockpit` and `Aegis/Advance Mk.2` respectively

  Scenario: Restore a cockpit outside the editing range and off the step
    Given a valid draft contains an `aegis` cockpit centred at `x = 100.12`, `y = -9.13`
    When I reopen ShipCAD
    Then the cockpit's centre remains at those exact coordinates

  Scenario: Reject a legacy cockpit draft
    Given storage is accessible and an otherwise valid draft contains a cockpit with the old ship key `wasp`
    When I open ShipCAD
    Then ShipCAD removes that draft and opens the seeded model without saving it

  Scenario: Reject a saved name that is too long
    Given a saved draft holds a mesh whose name is 33 characters long
    When I reopen ShipCAD
    Then ShipCAD rejects the draft under the model schema

  Scenario: Restore a height that is off the step
    Given Panel flatness has put the spine at `z = 3.12` and the workspace has autosaved
    When I reload ShipCAD in the same browser
    Then the spine is at `z = 3.12` and its panels are flat

  Scenario: Restore a split and its lock without snapping
    Given a valid draft contains an edge-locked node pair with positions off the edit steps
    When I reopen ShipCAD
    Then the same nodes are edge-locked to the same ordered anchors at the same ratio
    And both nodes are at their exact positions along the anchor segments

  Scenario: Restore scaled mesh coordinates without snapping
    Given I have scaled the seeded Hull to 105% and the workspace has autosaved
    When I reload ShipCAD in the same browser
    Then the wing tips are at `x = ±7.35`, `y = 13.65`
    And the nose is at `y = -25.2`

  Scenario: Reject a saved lock with a locked anchor
    Given a saved draft contains an edge lock that uses another edge-locked node as an anchor
    When I reopen ShipCAD
    Then ShipCAD rejects the draft under the model validity rule

  Scenario: Export without changing the model
    Given a draft with a panel and a placed cockpit
    When I export the SVG master and the Markdown integration brief
    Then the model has the same meshes, cockpits, nodes, faces and panels as before
```
