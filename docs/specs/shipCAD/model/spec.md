---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-11-30T15:49:04Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-30T11:56:35Z"
---

# Model

## Context

The model is the editable document a designer authors in [ShipCAD](../spec.md). It is the source of the ship body: the ship as the game draws it. The model holds what is drawn, which is meshes and placed production cockpits, and adds what only editing needs, such as nodes, mirror twins, panels, identities and order. Everything else in ShipCAD reads or refers to the model. [Selection](../selection/spec.md) refers to its elements, [Panels](../editor/body-shaping/panels/spec.md) refer to its faces, workspace autosave saves and restores it, and the SVG master, which is the ship body's artwork, and the Markdown integration brief are exported from it.

Those consumers stay consistent only if they agree on what the parts are, how a part is told from another, in what order the parts come and which facts are saved. This spec is that one definition. The editing rules stay with the specs that own them.

## Blueprint

| Term | Meaning |
| --- | --- |
| Ship body | The ship as the game draws it: its facets, each with a facet class, and the cockpits and other things drawn into it. The look is fake 3D: a facet's class stands for its virtual angle, and its colour comes from a colour map by class, not from 3D lighting. |
| Model | ShipCAD's editable document that produces the ship body. It adds what only editing needs, such as nodes, mirror twins, panels, identities and order. |
| Mesh | ShipCAD's word for a shape in the model with its own nodes and triangular faces. |

The model holds these parts.

| Part | What it is | Belongs to | Stored facts |
| --- | --- | --- | --- |
| Model | The whole document. It produces one ship body. | The workspace, which holds one. | Its meshes, cockpits, nodes, faces and panels, each in order. |
| Mesh | A shape with its own nodes and triangular faces, such as the wings. It is drawn into the ship body, over or under the other meshes. | The model. | Identity. |
| Cockpit | A placed production cockpit. It is drawn into the ship body but is not a mesh and has no nodes or faces. A model holds any number of cockpits, including none. | The model. | Identity, the production cockpit it shows and its `x` and `y`. |
| Node | A vertex of a mesh. | One mesh. | Identity, owning mesh, `x`, `y`, `z` and its mirror twin, or none for a centreline node. |
| Face | A triangle spanning three nodes of one mesh. | The same mesh as its nodes. | Identity, owning mesh and its three nodes by identity, in outward `+z` winding. |
| Panel | Faces of one mesh linked to stay in one plane. A flatness rule for editing; the ship body carries no panel. | The model. | The identities of its faces. |

Selection, the hover candidate, the reference sketch and its calibration, the [Backdrop](../editor/backdrop/spec.md) and the [Previews](../previews/spec.md) settings are workspace state, not parts of the model.

Faces are stored and are not regenerated from the nodes by a rule. A stored face keeps its identity whatever later happens to the nodes and faces around it, so a panel's references stay valid.

| Derived fact | Computed from |
| --- | --- |
| A face's vertex positions, normal and side | Its nodes' positions. |
| A face's shade step and colour | The shade step is the face's facet class under ShipCAD's fixed light, and the colour is that class's entry in the colour map. [Body shaping](../editor/body-shaping/spec.md) owns the shading rule. |
| A face's mirror twin | The face of the same mesh whose nodes are the twins of its nodes, a centreline node standing for itself. |
| A panel's plane and its twin panel | Its faces and their twins, under [Panels](../editor/body-shaping/panels/spec.md). |
| A node's panels | The panels of the faces it is a vertex of. |
| Artwork outlines and bounds | The mesh's surviving faces and their nodes' positions, and the production cockpit geometry. Nodes that no face uses do not contribute to the artwork. |

Derived facts are never saved; they are recomputed from the stored facts.

### Architecture

The Zod schemas in [`packages/ship-cad/src/lib/model-schema.ts`](../../../../packages/ship-cad/src/lib/model-schema.ts) are the source of truth for the model's exact shape, as part of ShipCAD's [CAD logic](../spec.md#architecture). This spec fixes what that shape must be able to say.

| Subject | The schema's shape |
| --- | --- |
| Saved shape | Workspace autosave holds the model in this shape and restores it through the same schema. The SVG master and the integration brief are written from the model and never read back; the SVG master holds artwork and no model data. |
| Stored facts only | The saved shape holds the stored facts in the parts table and no derived fact. |
| Panels | The model holds its panels, each a set of two or more face identities. |
| Heights | A node's `z` is any finite height inside Body shaping's range. The `0.5` step is a rule for the values an edit sets, not for what the model can hold, because [Panel flatness](../editor/body-shaping/panels/flatness/spec.md) gives nodes exact heights. A saved height restores to the same number. |
| Restore | A restore from autosave parses the saved shape, applies the Validity rule below and redraws from the result. |

### Constraints

| Rule | Behaviour |
| --- | --- |
| Identity | Meshes, cockpits, nodes and faces each have an identity: an opaque, non-empty string, unique across the whole model whatever the element's kind. It is given when the element is made and never changes or passes to another element. Moving, reshaping, linking, reordering, saving and restoring keep it. Nothing reads meaning from its text; owner, mirror twin and a face's nodes are stored facts of their own. It is never an array index or a draw order. |
| How identities are formed | A node's or face's identity is its owning mesh's identity joined to a name unique within that mesh, such as `body/nose`. A new identity never repeats one the model has held. |
| Panels have none | A panel has no identity. It is told from other panels by its faces, and nothing but the model refers to it. |
| Reference | A reference names an element's kind (node, surface or mesh) and its identity. A face is the element of the surface kind. Meshes and cockpits are both referenced under the mesh kind. |
| Order | The model keeps its meshes and cockpits together in one stable order, and its nodes and its faces each in one. The orders are stored. An edit to an element never moves it in that order. Later elements draw over earlier ones, so a cockpit that shows above the meshes comes after them. Selection's traversal and opening selection, hit-testing's topmost element and Panel flatness's node order all use this order. |
| Empty mesh | A mesh can hold no faces, and a node can belong to no face. A model with no faces is valid if it meets the other validity rules. [Remove Face](../editor/remove-face/spec.md) can leave a mesh in this state. |
| Mesh order | A mesh's nodes and faces sit together in the model's order. [Body shaping](../editor/body-shaping/spec.md) owns the order of the seeded mesh, whose first node is the nose. |
| Validity | In any model: identities are unique; every node and face names a mesh in the model; a face's three nodes are different nodes of its own mesh; a node's mirror twin is a node of the same mesh that names it back; and every [panel](../editor/body-shaping/panels/spec.md) holds two or more faces of one mesh, shares no face with another panel, has its twin panel and is flat. Positions meet Body shaping's Symmetry, Ranges and Valid shape rules. A model that breaks any of these is not restored. |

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
    Then the model has the same meshes, cockpits, nodes, faces and panels with the same identities in the same order
    And the nose is still the model's first node
    And each face's shade step, each face's mirror twin and each panel's twin panel are computed from the restored nodes, faces and panels

  Scenario: Restore a height that is off the step
    Given Panel flatness has put the spine at `z = 3.12` and the workspace has autosaved
    When I reload ShipCAD in the same browser
    Then the spine is at `z = 3.12` and its panels are flat

  Scenario: Export without changing the model
    Given a draft with a panel and a placed cockpit
    When I export the SVG master and the Markdown integration brief
    Then the model has the same meshes, cockpits, nodes, faces and panels as before
    And the SVG master holds the artwork and no model data
```
