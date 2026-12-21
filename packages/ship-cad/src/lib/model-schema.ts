import {
  COCKPIT_IDS,
  type CockpitId,
} from "@void-drift/design-system/cockpits";
import { z } from "zod";
import { COCKPITS } from "./cockpit-catalog";

export const HEIGHT_MIN = -64;
export const HEIGHT_MAX = 64;
export const HEIGHT_STEP = 0.25;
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

// A node's height: any finite z inside the range. The 0.25 step is a rule for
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
// A display label for a layer: 1 to 32 characters without leading or
// trailing whitespace. It is never an identity and need not be unique.
export const partNameSchema = z
  .string()
  .min(1)
  .max(NAME_MAX)
  .refine((name) => name === name.trim(), {
    message: "A name has no leading or trailing whitespace",
  });

// Local draft limits for import controls. Length includes the data URL prefix;
// dimensions are positive CAD units, rotation is clockwise degrees.
export const MESH_STAMP_DATA_URL_MAX = 2_000_000;
export const MESH_STAMP_ASSET_BUDGET = 3_000_000;
export const MESH_STAMP_COUNT_MAX = 100;
export const MESH_STAMP_SIZE_MAX = 10000;
// Check the PNG container, not image pixels or CRCs; decoding remains the browser's job.
function isPngDataUrl(url: string): boolean {
  const prefix = "data:image/png;base64,";
  if (!url.startsWith(prefix)) return false;
  const encoded = url.slice(prefix.length);
  if (
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      encoded,
    )
  )
    return false;
  try {
    const bytes = atob(encoded);
    if (btoa(bytes) !== encoded || bytes.slice(0, 8) !== "\x89PNG\r\n\x1a\n")
      return false;
    const u32 = (i: number) =>
      bytes.charCodeAt(i) * 0x1000000 +
      (bytes.charCodeAt(i + 1) << 16) +
      (bytes.charCodeAt(i + 2) << 8) +
      bytes.charCodeAt(i + 3);
    let offset = 8;
    let imageData = false;
    let first = true;
    while (offset + 12 <= bytes.length) {
      const length = u32(offset);
      const type = bytes.slice(offset + 4, offset + 8);
      const end = offset + 12 + length;
      if (end > bytes.length) return false;
      if (first) {
        if (
          type !== "IHDR" ||
          length !== 13 ||
          !u32(offset + 8) ||
          !u32(offset + 12)
        )
          return false;
        const depth = bytes.charCodeAt(offset + 16);
        const color = bytes.charCodeAt(offset + 17);
        const depths: Record<number, number[]> = {
          0: [1, 2, 4, 8, 16],
          2: [8, 16],
          3: [1, 2, 4, 8],
          4: [8, 16],
          6: [8, 16],
        };
        if (
          !depths[color]?.includes(depth) ||
          bytes.charCodeAt(offset + 18) !== 0 ||
          bytes.charCodeAt(offset + 19) !== 0 ||
          bytes.charCodeAt(offset + 20) > 1
        )
          return false;
        first = false;
      } else if (type === "IHDR") return false;
      if (type === "IDAT" && length > 0) imageData = true;
      if (type === "IEND")
        return length === 0 && imageData && end === bytes.length;
      offset = end;
    }
  } catch {
    return false;
  }
  return false;
}

export const meshStampSchema = z.object({
  id: elementIdSchema,
  name: partNameSchema,
  dataUrl: z
    .string()
    .max(MESH_STAMP_DATA_URL_MAX)
    .refine(isPngDataUrl, "Expected an embedded PNG"),
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().positive().max(MESH_STAMP_SIZE_MAX),
  height: z.number().finite().positive().max(MESH_STAMP_SIZE_MAX),
  rotation: z.number().finite(),
});
export type MeshStamp = z.infer<typeof meshStampSchema>;

export const colormapIdSchema = z.enum([
  "ship",
  "weapon",
  "equipment",
  "adv-mk2",
  "chrome",
]);
export type ColormapId = z.infer<typeof colormapIdSchema>;

// A mesh: a shape with its own nodes and triangular faces.
export const meshPartSchema = z.object({
  kind: z.literal("mesh"),
  id: elementIdSchema,
  name: partNameSchema,
  colormap: colormapIdSchema.default("ship"),
  stamps: z.array(meshStampSchema).max(MESH_STAMP_COUNT_MAX).optional(),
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

export const CIRCLE_RADIUS_MIN = 0.25;
export const CIRCLE_RADIUS_MAX = 64;
export const CIRCLE_RADIUS_STEP = 0.25;
export const circleAppearanceSchema = z.enum(["raised", "recessed"]);
export type CircleAppearance = z.infer<typeof circleAppearanceSchema>;
export type CircleAxis = "x" | "y" | "radius";

export const circlePartSchema = z.object({
  kind: z.literal("circle"),
  id: elementIdSchema,
  name: partNameSchema,
  x: z.number().finite(),
  y: z.number().finite(),
  radius: z.number().finite().positive(),
  colormap: colormapIdSchema,
  appearance: circleAppearanceSchema,
});
export type CirclePart = z.infer<typeof circlePartSchema>;

export const modelPartSchema = z.discriminatedUnion("kind", [
  meshPartSchema,
  cockpitPartSchema,
  circlePartSchema,
]);
export type ModelPart = z.infer<typeof modelPartSchema>;

// Inspect the envelope before validating known layers. An invalid known
// payload must never fall back to an opaque record.
export const layerHeadersSchema = z.array(
  z.object({ kind: z.string().min(1), id: elementIdSchema }),
);
type LayerHeader = z.infer<typeof layerHeadersSchema>[number];

// Symbol keys survive immutable edits without competing with JSON fields.
// Each slot counts the visible parts preceding its record.
export const opaqueLayers = Symbol("opaqueLayers");
export type OpaqueLayer = { before: number; record: LayerHeader };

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

export const faceCurveSchema = z.object({
  smooth: elementIdSchema,
  corner: elementIdSchema,
  guide: elementIdSchema,
  reach: z.number().finite().positive(),
  second: z
    .object({ guide: elementIdSchema, reach: z.number().finite().positive() })
    .optional(),
});
export type FaceCurve = z.infer<typeof faceCurveSchema>;

// A triangle spanning three nodes of its own mesh, in outward +z winding.
export const modelFaceSchema = z.object({
  id: elementIdSchema,
  // The owning mesh.
  mesh: elementIdSchema,
  nodes: z.tuple([elementIdSchema, elementIdSchema, elementIdSchema]),
  curves: z.array(faceCurveSchema).optional(),
  shadeAdjustment: z
    .number()
    .int()
    .min(-10)
    .max(10)
    .refine((value) => value !== 0)
    .optional(),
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
  "aegis-advance-mk2": COCKPITS["aegis-advance-mk2"].name,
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

export function newCircleName(held: Iterable<string>): string {
  const names = new Set(held);
  let n = 1;
  while (names.has(`Circle ${n}`)) n++;
  return `Circle ${n}`;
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
  const circles = new Set<string>();
  for (const part of parts) {
    if (!named(part) || typeof part.name !== "string") continue;
    if (part.kind === "mesh") held.add(part.name);
    if (part.kind === "circle") circles.add(part.name);
  }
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
    if (part.kind === "circle") {
      const name = newCircleName(circles);
      circles.add(name);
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
export const LIGHT_MODEL_VERSION = "1.0.0";
export const CIRCLE_MODEL_VERSION = "1.1.0";
export const STABILIZER_MODEL_VERSION = "1.1.0";
export const FACET_RESPONSE_MODEL_VERSION = "2.0.0";
export const CURRENT_MODEL_VERSION = FACET_RESPONSE_MODEL_VERSION;
export const formatVersionSchema = z
  .string()
  .regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
// Compare validated release versions without losing precision on long components.
export function laterVersion(source: string, required: string): string {
  const left = source.split(".").map(BigInt);
  const right = required.split(".").map(BigInt);
  const difference = left.findIndex((component, i) => component !== right[i]);
  return difference >= 0 && right[difference] > left[difference]
    ? required
    : source;
}

export const lightSchema = z.object({
  direction: z.number().finite().min(0).lt(360),
  elevation: z.number().finite().min(0).max(90),
  response: z.enum(["classic", "balanced"]).optional(),
  contrast: z.number().finite().min(50).max(200).multipleOf(10).optional(),
});
export type Light = z.infer<typeof lightSchema>;
// Position and exhaust bearing describe the starboard outlet; the port
// outlet is its mirror. Array order identifies pairs within the editor.
export const stabilizerPairSchema = z.object({
  x: z.number().finite().nonnegative(),
  y: z.number().finite(),
  aim: z.number().finite(),
  side: z.union([z.literal(1), z.literal(-1)]),
});
export type StabilizerPair = z.infer<typeof stabilizerPairSchema>;
export const DEFAULT_LIGHT: Readonly<Light> = Object.freeze({
  direction: 360 - (Math.atan2(2, 1) * 180) / Math.PI,
  elevation: (Math.asin(2 / 3) * 180) / Math.PI,
});
export const NEW_DESIGN_LIGHT: Readonly<Light> = Object.freeze({
  ...DEFAULT_LIGHT,
  response: "balanced",
  contrast: 100,
});

export const legacyHeightSchema = z.object({
  nodes: z.array(z.object({ z: z.number().finite().min(-12).max(12) })),
});

const legacyPayloadSchema = z.object({
  parts: z.array(
    z.discriminatedUnion("kind", [meshPartSchema, cockpitPartSchema]),
  ),
  nodes: z.array(modelNodeSchema),
  faces: z.array(modelFaceSchema),
  panels: z.array(panelSchema),
});
const storedModelSchema = legacyPayloadSchema.extend({
  parts: z.array(modelPartSchema),
  version: formatVersionSchema.optional(),
  light: lightSchema,
  stabilizers: z.array(stabilizerPairSchema).optional(),
});
const withinStampBudget = (model: Pick<Model, "parts">) =>
  stampAssetLength(model) <= MESH_STAMP_ASSET_BUDGET;

export const modelSchema = z.preprocess(
  nameUnnamedParts,
  storedModelSchema.refine(
    withinStampBudget,
    "Stamp assets exceed the draft budget",
  ),
);
export const version0ModelSchema = z.preprocess(
  nameUnnamedParts,
  legacyPayloadSchema
    .extend({ version: z.literal(0) })
    .refine(withinStampBudget, "Stamp assets exceed the draft budget"),
);
export type Model = z.infer<typeof storedModelSchema> & {
  [opaqueLayers]?: OpaqueLayer[];
};

export function modelElements(model: Model): { id: string }[] {
  return [
    ...model.parts,
    ...(model[opaqueLayers] ?? []).map(({ record }) => record),
    ...model.nodes,
    ...model.faces,
    ...model.parts.flatMap((part) =>
      part.kind === "mesh" ? (part.stamps ?? []) : [],
    ),
  ];
}

export function stampAssetLength(model: Pick<Model, "parts">): number {
  return model.parts.reduce(
    (total, part) =>
      total +
      (part.kind === "mesh"
        ? (part.stamps ?? []).reduce(
            (sum, stamp) => sum + stamp.dataUrl.length,
            0,
          )
        : 0),
    0,
  );
}
