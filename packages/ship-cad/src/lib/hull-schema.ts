import { z } from "zod";
import { shipColors } from "./colormaps";

export const HEIGHT_MIN = -12;
export const HEIGHT_MAX = 12;
export const HEIGHT_STEP = 0.5;
export const DEFAULT_HEIGHT = 0;

// Shoulder width is measured from the centreline, not across the hull.
export const SHOULDER_MIN = 4;
export const SHOULDER_MAX = 28;
export const DEFAULT_SHOULDER_WIDTH = 14;
export const SHOULDER_Y = 0;

export const shoulderWidthSchema = z
  .number()
  .finite()
  .min(SHOULDER_MIN)
  .max(SHOULDER_MAX);

export const heightSchema = z
  .number()
  .finite()
  .min(HEIGHT_MIN)
  .max(HEIGHT_MAX)
  .multipleOf(HEIGHT_STEP);

export const selectionModeSchema = z.enum(["node", "surface", "object"]);
export const cadPoint2DSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});
export const hullBoundsSchema = z.object({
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
export type SelectionMode = z.infer<typeof selectionModeSchema>;
export type CadPoint2D = z.infer<typeof cadPoint2DSchema>;
export type HullBounds = z.infer<typeof hullBoundsSchema>;

const vertexSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
});

const faceSchema = z.object({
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
export type HullFace = z.infer<typeof faceSchema>;
