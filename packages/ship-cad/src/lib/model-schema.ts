import { z } from "zod";

export const HEIGHT_MIN = -12;
export const HEIGHT_MAX = 12;
export const HEIGHT_STEP = 0.5;
export const DEFAULT_HEIGHT = 0;

// X is a node's distance from the centreline. A mirrored node keeps at least
// MIRROR_X_MIN from it; a centreline node stays at x = 0.
export const X_MIN = 0;
export const X_MAX = 28;
export const X_STEP = 0.25;
export const MIRROR_X_MIN = 0.25;
export const Y_MIN = -32;
export const Y_MAX = 32;
export const Y_STEP = 0.25;

// A node's height: any finite z inside the range. The 0.5 step is a rule for
// the values an edit sets, not for what the model can hold.
export const heightSchema = z.number().finite().min(HEIGHT_MIN).max(HEIGHT_MAX);

const vertexSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
});
export type Vertex = z.infer<typeof vertexSchema>;

// Identity of a model element: an opaque, non-empty string, unique across the
// whole model whatever the element's kind. It is never an array index and is
// never parsed; owner, mirror twin and a face's nodes are stored facts.
export const elementIdSchema = z.string().min(1);

// The node coordinates an edit can set. `x` is edited as a distance from the
// centreline.
export const nodeAxisSchema = z.enum(["x", "y", "z"]);
export type NodeAxis = z.infer<typeof nodeAxisSchema>;

// The model stores facts only. Everything else (vertex positions, normals,
// sides, shade steps, colours, face twins, panel planes, twin panels, outlines
// and bounds) is derived in `model.ts`.

// A mesh: a shape with its own nodes and triangular faces.
export const meshPartSchema = z.object({
  kind: z.literal("mesh"),
  id: elementIdSchema,
});
export type MeshPart = z.infer<typeof meshPartSchema>;

export const cockpitShipSchema = z.enum(["fighter", "scout", "wasp"]);

// A placed production cockpit. It is drawn into the ship body but is not a
// mesh and has no nodes or faces.
export const cockpitPartSchema = z.object({
  kind: z.literal("cockpit"),
  id: elementIdSchema,
  // The production cockpit it shows.
  ship: cockpitShipSchema,
  x: z.number().finite(),
  y: z.number().finite(),
});
export type CockpitPart = z.infer<typeof cockpitPartSchema>;
// What drawing and hit-testing need of a placed cockpit.
export type PlacedCockpit = Pick<CockpitPart, "ship" | "x" | "y">;

// Meshes and cockpits share one draw order, so they are one list of parts.
export const modelPartSchema = z.discriminatedUnion("kind", [
  meshPartSchema,
  cockpitPartSchema,
]);
export type ModelPart = z.infer<typeof modelPartSchema>;

// A vertex of one mesh.
export const modelNodeSchema = z.object({
  id: elementIdSchema,
  // The owning mesh.
  mesh: elementIdSchema,
  x: z.number().finite(),
  y: z.number().finite(),
  z: heightSchema,
  // The node's mirror twin across the centreline; null for a centreline node.
  mirror: elementIdSchema.nullable(),
});
export type ModelNode = z.infer<typeof modelNodeSchema>;

// A triangle spanning three nodes of its own mesh, in outward +z winding.
export const modelFaceSchema = z.object({
  id: elementIdSchema,
  // The owning mesh.
  mesh: elementIdSchema,
  nodes: z.tuple([elementIdSchema, elementIdSchema, elementIdSchema]),
});
export type ModelFace = z.infer<typeof modelFaceSchema>;

// Faces of one mesh linked to stay in one plane. A panel has no identity; it
// is told from other panels by its faces.
export const panelSchema = z.object({
  faces: z.array(elementIdSchema).min(2),
});
export type Panel = z.infer<typeof panelSchema>;

// The model: ShipCAD's editable document, as stored. Each list is in its
// stable order; later parts draw over earlier ones.
export const modelSchema = z.object({
  parts: z.array(modelPartSchema),
  nodes: z.array(modelNodeSchema),
  faces: z.array(modelFaceSchema),
  panels: z.array(panelSchema),
});
export type Model = z.infer<typeof modelSchema>;
