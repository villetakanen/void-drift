import { z } from "zod";
import { shipColors } from "./colormaps";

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

// The seeded body's shoulder distance from the centreline and row.
export const DEFAULT_SHOULDER_WIDTH = 14;
export const SHOULDER_Y = 0;

// A seed shoulder distance: any distance a mirrored node may take.
export const shoulderWidthSchema = z
  .number()
  .finite()
  .min(MIRROR_X_MIN)
  .max(X_MAX);

export const heightSchema = z
  .number()
  .finite()
  .min(HEIGHT_MIN)
  .max(HEIGHT_MAX)
  .multipleOf(HEIGHT_STEP);

export const cadPoint2DSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});
export const bodyBoundsSchema = z.object({
  minX: z.number().finite(),
  maxX: z.number().finite(),
  width: z.number().finite(),
  minY: z.number().finite(),
  maxY: z.number().finite(),
  length: z.number().finite(),
  minZ: z.number().finite(),
  maxZ: z.number().finite(),
  relief: z.number().finite(),
});
export type CadPoint2D = z.infer<typeof cadPoint2DSchema>;
export type BodyBounds = z.infer<typeof bodyBoundsSchema>;

const vertexSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
});

// Identity of a model element: opaque stable data, never an array index and
// never parsed. Ids are unique across the whole model document; owner, mirror
// and edge are explicit fields.
export const elementIdSchema = z.string().min(1);

export const modelNodeSchema = z.object({
  id: elementIdSchema,
  // The object this node belongs to.
  objectId: elementIdSchema,
  // The node's mirror twin across the centreline; null when it has none.
  mirror: elementIdSchema.nullable(),
  x: z.number().finite(),
  y: z.number().finite(),
  // The node's own height; a mirror twin shares it.
  z: heightSchema,
});

// A node's editable position. Body shaping holds every node's x, y and z.
export const nodePositionSchema = z.object({
  x: z.number().finite().min(-X_MAX).max(X_MAX),
  y: z.number().finite().min(Y_MIN).max(Y_MAX),
  z: heightSchema,
});
export type NodePosition = z.infer<typeof nodePositionSchema>;

// The position of each body node, keyed by node id. Mirror twins share their
// distance from the centreline, y and z on opposite sides.
export const nodePositionsSchema = z.record(
  elementIdSchema,
  nodePositionSchema,
);
export type NodePositions = z.infer<typeof nodePositionsSchema>;

// The node coordinates an edit can set. `x` is edited as a distance from the
// centreline.
export const nodeAxisSchema = z.enum(["x", "y", "z"]);
export type NodeAxis = z.infer<typeof nodeAxisSchema>;

export const placedCockpitSchema = z.object({
  ship: z.enum(["fighter", "scout", "wasp"]),
  x: z.number().finite(),
  y: z.number().finite(),
});
export type PlacedCockpit = z.infer<typeof placedCockpitSchema>;
export const cockpitObjectSchema = z.object({
  id: elementIdSchema,
  cockpit: placedCockpitSchema,
});
export type CockpitObject = z.infer<typeof cockpitObjectSchema>;
export const modelObjectSchema = z.object({
  id: elementIdSchema,
  cockpit: placedCockpitSchema.optional(),
});

const faceSchema = z.object({
  id: elementIdSchema,
  // The object this face belongs to.
  objectId: elementIdSchema,
  // The two perimeter nodes this face spans, in perimeter order.
  edge: z.tuple([elementIdSchema, elementIdSchema]),
  side: z.enum(["port", "starboard"]),
  vertices: z.tuple([vertexSchema, vertexSchema, vertexSchema]),
  shade: z
    .number()
    .int()
    .min(0)
    .max(shipColors.length - 1),
  color: z.enum(shipColors),
});

export type Vertex = z.infer<typeof vertexSchema>;
export type ModelFace = z.infer<typeof faceSchema>;
export type ModelNode = z.infer<typeof modelNodeSchema>;
export type ModelObject = z.infer<typeof modelObjectSchema>;

// The read model selection resolves references against.
export const modelSchema = z.object({
  nodes: z.array(modelNodeSchema),
  faces: z.array(faceSchema),
  objects: z.array(modelObjectSchema),
});
export type Model = z.infer<typeof modelSchema>;
