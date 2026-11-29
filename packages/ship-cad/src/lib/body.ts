import { shipColors } from "./colormaps";
import {
  type BodyBounds,
  type CadPoint2D,
  DEFAULT_SHOULDER_WIDTH,
  HEIGHT_MAX,
  HEIGHT_MIN,
  HEIGHT_STEP,
  heightSchema,
  type Model,
  type ModelFace,
  type ModelNode,
  SHOULDER_MAX,
  SHOULDER_MIN,
  SHOULDER_Y,
  shoulderWidthSchema,
} from "./model-schema";

export {
  DEFAULT_HEIGHT,
  DEFAULT_SHOULDER_WIDTH,
  HEIGHT_MAX,
  HEIGHT_MIN,
  HEIGHT_STEP,
  type Model,
  type ModelFace,
  type ModelNode,
  type ModelObject,
  SHOULDER_MAX,
  SHOULDER_MIN,
  SHOULDER_Y,
  type Vertex,
} from "./model-schema";

// Unit vector pointing port, forward and above (normalized from -2, -1, 2).
const light = { x: -2 / 3, y: -1 / 3, z: 2 / 3 };

// Identity of the primary body.
export const PRIMARY_BODY_ID = "body";
const SPINE_LOCAL_ID = "spine";

// Element ids are opaque and unique across the document: a generator's local
// name is namespaced by its owning object. Nothing may parse the result.
const scoped = (objectId: string, local: string) => `${objectId}/${local}`;

// The perimeter nodes in outline order. Identity and mirror twin are declared
// here with the element, so they survive any change of geometry.
const PERIMETER = [
  { id: "nose", mirror: null, at: () => ({ x: 0, y: -24 }) },
  {
    id: "port-shoulder",
    mirror: "starboard-shoulder",
    at: (w: number) => ({ x: -w, y: SHOULDER_Y }),
  },
  {
    id: "port-wing-tip",
    mirror: "starboard-wing-tip",
    at: () => ({ x: -7, y: 13 }),
  },
  {
    id: "port-wing-root",
    mirror: "starboard-wing-root",
    at: () => ({ x: -4, y: 13 }),
  },
  {
    id: "port-transom",
    mirror: "starboard-transom",
    at: () => ({ x: -4, y: 20 }),
  },
  { id: "transom-centre", mirror: null, at: () => ({ x: 0, y: 20 }) },
  {
    id: "starboard-transom",
    mirror: "port-transom",
    at: () => ({ x: 4, y: 20 }),
  },
  {
    id: "starboard-wing-root",
    mirror: "port-wing-root",
    at: () => ({ x: 4, y: 13 }),
  },
  {
    id: "starboard-wing-tip",
    mirror: "port-wing-tip",
    at: () => ({ x: 7, y: 13 }),
  },
  {
    id: "starboard-shoulder",
    mirror: "port-shoulder",
    at: (w: number) => ({ x: w, y: SHOULDER_Y }),
  },
] as const;

function shadeFace(
  id: string,
  objectId: string,
  edge: ModelFace["edge"],
  side: ModelFace["side"],
  vertices: ModelFace["vertices"],
): ModelFace {
  const [a, b, c] = vertices;
  const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const ac = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
  const nx = ab.y * ac.z - ab.z * ac.y;
  const ny = ab.z * ac.x - ab.x * ac.z;
  const nz = ab.x * ac.y - ab.y * ac.x;
  const dot =
    (nx * light.x + ny * light.y + nz * light.z) / Math.hypot(nx, ny, nz);

  // Subtract the flat normal's dot product so the baseline is the middle step.
  const last = shipColors.length - 1;
  const middle = last / 2;
  const shade = Math.min(
    last,
    Math.max(0, Math.round(middle - middle * (dot - light.z))),
  );
  return {
    id,
    objectId,
    edge,
    side,
    vertices,
    shade,
    color: shipColors[shade],
  };
}

export function clampShoulderWidth(width: number): number {
  const finite = shoulderWidthSchema.finite().safeParse(width);
  if (finite.success) return finite.data;
  // Reject non-finite input rather than letting NaN enter geometry.
  if (!Number.isFinite(width))
    throw new RangeError("Shoulder width must be finite");
  return Math.min(SHOULDER_MAX, Math.max(SHOULDER_MIN, width));
}

export function clampSpineHeight(height: number): number {
  if (!Number.isFinite(height)) throw new RangeError("Height must be finite");
  const clamped = Math.min(HEIGHT_MAX, Math.max(HEIGHT_MIN, height));
  const snapped = Math.round(clamped / HEIGHT_STEP) * HEIGHT_STEP;
  return heightSchema.parse(snapped === 0 ? 0 : snapped);
}

export function screenToCad(
  offsetX: number,
  offsetY: number,
  width: number,
  height: number,
  scale: number,
): { x: number; y: number } {
  if (
    ![offsetX, offsetY, width, height, scale].every(Number.isFinite) ||
    scale <= 0
  ) {
    throw new RangeError(
      "Coordinates and scale must be finite and scale positive",
    );
  }
  const x = (offsetX - width / 2) / scale;
  const y = (offsetY - height / 2) / scale;
  return { x: x === 0 ? 0 : x, y: y === 0 ? 0 : y };
}

// Ordered around the perimeter; only the paired shoulders depend on width.
export function bodyOutline(shoulderWidth: number): { x: number; y: number }[] {
  const width = shoulderWidthSchema.parse(shoulderWidth);
  return PERIMETER.map((node) => node.at(width));
}

export function bodyFaces(
  height: number,
  shoulderWidth = DEFAULT_SHOULDER_WIDTH,
  objectId = PRIMARY_BODY_ID,
): ModelFace[] {
  const ridge = { x: 0, y: SHOULDER_Y, z: heightSchema.parse(height) };
  const outline = bodyOutline(shoulderWidth).map((point) => ({
    ...point,
    z: 0,
  }));
  // Reverse each perimeter edge to give the shared fan +z winding.
  return outline.map((point, index) => {
    const next = (index + 1) % outline.length;
    const [from, to] = [PERIMETER[index].id, PERIMETER[next].id];
    const edge: ModelFace["edge"] = [
      scoped(objectId, from),
      scoped(objectId, to),
    ];
    return shadeFace(
      scoped(objectId, `face:${from}:${to}`),
      objectId,
      edge,
      index < outline.length / 2 ? "port" : "starboard",
      [ridge, outline[next], point],
    );
  });
}

// Every node: the perimeter in outline order, then the spine vertex.
export function bodyNodes(
  height: number,
  shoulderWidth = DEFAULT_SHOULDER_WIDTH,
  objectId = PRIMARY_BODY_ID,
): ModelNode[] {
  const outline = bodyOutline(shoulderWidth);
  return [
    ...PERIMETER.map((node, i) => ({
      id: scoped(objectId, node.id),
      objectId,
      mirror: node.mirror && scoped(objectId, node.mirror),
      ...outline[i],
      z: 0,
    })),
    {
      id: scoped(objectId, SPINE_LOCAL_ID),
      objectId,
      mirror: null,
      x: 0,
      y: SHOULDER_Y,
      z: heightSchema.parse(height),
    },
  ];
}

// The model's elements by kind, in stable order.
export function buildModel(
  height: number,
  shoulderWidth = DEFAULT_SHOULDER_WIDTH,
  objectId = PRIMARY_BODY_ID,
): Model {
  return {
    nodes: bodyNodes(height, shoulderWidth, objectId),
    faces: bodyFaces(height, shoulderWidth, objectId),
    objects: [{ id: objectId }],
  };
}

export function faceCentroid(face: ModelFace): CadPoint2D {
  const [a, b, c] = face.vertices;
  return { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
}

export function hitTestFace(
  faces: readonly ModelFace[],
  point: CadPoint2D,
): number | null {
  const cross = (a: CadPoint2D, b: CadPoint2D) =>
    (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
  for (let i = 0; i < faces.length; i++) {
    const [a, b, c] = faces[i].vertices;
    const values = [cross(a, b), cross(b, c), cross(c, a)];
    const tolerance = 1e-9;
    if (
      !(values.some((v) => v < -tolerance) && values.some((v) => v > tolerance))
    )
      return i;
  }
  return null;
}

export function bodyBounds(
  outline: readonly CadPoint2D[],
  height: number,
): BodyBounds {
  if (!outline.length || !Number.isFinite(height))
    throw new RangeError(
      "Bounds require a non-empty outline and finite height",
    );
  const normalize = (n: number) => (n === 0 ? 0 : n);
  const minX = normalize(Math.min(...outline.map((p) => p.x)));
  const maxX = normalize(Math.max(...outline.map((p) => p.x)));
  const minY = normalize(Math.min(...outline.map((p) => p.y)));
  const maxY = normalize(Math.max(...outline.map((p) => p.y)));
  const minZ = normalize(Math.min(0, height));
  const maxZ = normalize(Math.max(0, height));
  return {
    minX,
    maxX,
    width: normalize(maxX - minX),
    minY,
    maxY,
    length: normalize(maxY - minY),
    minZ,
    maxZ,
    relief: normalize(maxZ - minZ),
  };
}
