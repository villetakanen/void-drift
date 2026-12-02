import {
  COCKPIT_IDS,
  COCKPITS,
  type CockpitId,
} from "@void-drift/design-system/cockpits";
import { z } from "zod";

export const HEIGHT_MIN = -12;
export const HEIGHT_MAX = 12;
export const HEIGHT_STEP = 0.5;
export const DEFAULT_HEIGHT = 0;

export const SLIDE_MIN = 0.05;
export const SLIDE_MAX = 0.95;
export const SLIDE_STEP = 0.05;
export const SLIDE_PERCENT_MIN = 5;
export const SLIDE_PERCENT_MAX = 95;
export const SLIDE_PERCENT_STEP = 5;

// X is a node's distance from the centreline. A mirrored node keeps at least
// MIRROR_X_MIN from it; a centreline node stays at x = 0.
export const X_MIN = 0;
export const X_MAX = 64;
export const X_STEP = 0.25;
export const MIRROR_X_MIN = 0.25;
export const Y_MIN = -64;
export const Y_MAX = 64;
export const Y_STEP = 0.25;
export const COCKPIT_X_MIN = -X_MAX;
export const COCKPIT_X_MAX = X_MAX;
export const COCKPIT_Y_MIN = Y_MIN;
export const COCKPIT_Y_MAX = Y_MAX;
export const COCKPIT_STEP = 0.25;
export const MESH_SCALE_MIN = 50;
export const MESH_SCALE_MAX = 200;
export const MESH_SCALE_STEP = 5;
export const MESH_SCALE_REST = 100;
export const MESH_MOVE_Y_MIN = -64;
export const MESH_MOVE_Y_MAX = 64;
export const MESH_MOVE_Y_STEP = 0.25;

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

export const NAME_MAX = 32;
// A display label for a mesh or cockpit: 1 to 32 characters without leading or
// trailing whitespace. It is never an identity and need not be unique.
export const partNameSchema = z
  .string()
  .min(1)
  .max(NAME_MAX)
  .refine((name) => name === name.trim(), {
    message: "A name has no leading or trailing whitespace",
  });

// A mesh: a shape with its own nodes and triangular faces.
export const meshPartSchema = z.object({
  kind: z.literal("mesh"),
  id: elementIdSchema,
  name: partNameSchema,
});
export type MeshPart = z.infer<typeof meshPartSchema>;

export const cockpitIdSchema = z.enum(COCKPIT_IDS);

// A placed production cockpit. It is drawn into the ship body but is not a
// mesh and has no nodes or faces.
export const cockpitPartSchema = z.object({
  kind: z.literal("cockpit"),
  id: elementIdSchema,
  name: partNameSchema,
  // The production cockpit it shows.
  cockpit: cockpitIdSchema,
  x: z.number().finite(),
  y: z.number().finite(),
});
export type CockpitPart = z.infer<typeof cockpitPartSchema>;
// What drawing and hit-testing need of a placed cockpit.
export type PlacedCockpit = Pick<CockpitPart, "cockpit" | "x" | "y">;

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
  edgeLock: z
    .object({
      start: elementIdSchema,
      end: elementIdSchema,
      t: z.number().finite().gt(0).lt(1),
    })
    .optional(),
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

export const FIRST_MESH_NAME = "Hull";
export const COCKPIT_NAMES: Record<CockpitId, string> = {
  aegis: COCKPITS.aegis.name,
  daehan: COCKPITS.daehan.name,
  lhi: COCKPITS.lhi.name,
};

// The default name of a new mesh: `Mesh N` for the smallest N from 2 up that no
// mesh in `held` carries.
export function newMeshName(held: Iterable<string>): string {
  const names = new Set(held);
  let n = 2;
  while (names.has(`Mesh ${n}`)) n++;
  return `Mesh ${n}`;
}

// Drafts saved before names existed hold none. Names such parts in the model's
// order: the first mesh `Hull`, other meshes a new mesh's default and cockpits
// the name of their production cockpit. Anything else passes through untouched
// for the schema to judge.
function nameUnnamedParts(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  const parts = (value as { parts?: unknown }).parts;
  if (!Array.isArray(parts)) return value;
  const named = (part: unknown): part is { kind: string; name?: unknown } =>
    typeof part === "object" && part !== null;
  const held = new Set<string>();
  for (const part of parts)
    if (named(part) && part.kind === "mesh" && typeof part.name === "string")
      held.add(part.name);
  let firstMesh = true;
  const next = parts.map((part) => {
    if (!named(part)) return part;
    const first = part.kind === "mesh" && firstMesh;
    if (part.kind === "mesh") firstMesh = false;
    if (part.name !== undefined) return part;
    if (part.kind === "mesh") {
      const name = first ? FIRST_MESH_NAME : newMeshName(held);
      held.add(name);
      return { ...part, name };
    }
    const cockpit = cockpitIdSchema.safeParse(
      (part as { cockpit?: unknown }).cockpit,
    );
    return cockpit.success
      ? { ...part, name: COCKPIT_NAMES[cockpit.data] }
      : part;
  });
  return { ...(value as object), parts: next };
}

// The model: ShipCAD's editable document, as stored. Each list is in its
// stable order; later parts draw over earlier ones.
const storedModelSchema = z.object({
  parts: z.array(modelPartSchema),
  nodes: z.array(modelNodeSchema),
  faces: z.array(modelFaceSchema),
  panels: z.array(panelSchema),
});
export const modelSchema = z.preprocess(nameUnnamedParts, storedModelSchema);
export type Model = z.infer<typeof storedModelSchema>;
