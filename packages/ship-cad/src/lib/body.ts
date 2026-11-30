import { shipColors } from "./colormaps";
import {
  type BodyBounds,
  type CadPoint2D,
  DEFAULT_HEIGHT,
  DEFAULT_SHOULDER_WIDTH,
  MIRROR_X_MIN,
  type Model,
  type ModelFace,
  type ModelNode,
  type NodePositions,
  nodePositionsSchema,
  SHOULDER_Y,
  shoulderWidthSchema,
} from "./model-schema";

export {
  DEFAULT_HEIGHT,
  DEFAULT_SHOULDER_WIDTH,
  HEIGHT_MAX,
  HEIGHT_MIN,
  HEIGHT_STEP,
  MIRROR_X_MIN,
  type Model,
  type ModelFace,
  type ModelNode,
  type ModelObject,
  type NodeAxis,
  type NodePositions,
  SHOULDER_Y,
  type Vertex,
  X_MAX,
  X_MIN,
  X_STEP,
  Y_MAX,
  Y_MIN,
  Y_STEP,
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

// The seeded outline, ordered around the perimeter; only the paired shoulders
// depend on the seed shoulder width.
export function bodyOutline(shoulderWidth: number): { x: number; y: number }[] {
  const width = shoulderWidthSchema.parse(shoulderWidth);
  return PERIMETER.map((node) => node.at(width));
}

// The seeded body's node positions: the seeded outline and the spine abeam of
// the shoulders, every node at the baseline.
export function seedPositions(
  shoulderWidth = DEFAULT_SHOULDER_WIDTH,
  objectId = PRIMARY_BODY_ID,
): NodePositions {
  const outline = bodyOutline(shoulderWidth);
  return Object.fromEntries([
    ...PERIMETER.map((node, i) => [
      scoped(objectId, node.id),
      { ...outline[i], z: DEFAULT_HEIGHT },
    ]),
    [
      scoped(objectId, SPINE_LOCAL_ID),
      { x: 0, y: SHOULDER_Y, z: DEFAULT_HEIGHT },
    ],
  ]);
}

// Each node's side of the centreline: -1 port, 1 starboard, 0 on it.
const sideOf = (node: (typeof PERIMETER)[number]) =>
  Math.sign(node.at(DEFAULT_SHOULDER_WIDTH).x);

// Why positions do not make a valid body, or null when they do. A valid body
// has every node; centreline nodes at x = 0; each mirrored node on its own side
// at least MIRROR_X_MIN from the centreline, sharing its distance, y and z with
// its twin; and no face folded or collapsed to zero area in plan.
export function shapeProblem(
  positions: NodePositions,
  objectId = PRIMARY_BODY_ID,
): string | null {
  const parsed = nodePositionsSchema.safeParse(positions);
  if (!parsed.success) return "Positions are out of range";
  const at = (local: string) => parsed.data[scoped(objectId, local)];
  const spine = at(SPINE_LOCAL_ID);
  if (!spine) return `Missing node: ${SPINE_LOCAL_ID}`;
  if (spine.x !== 0)
    return `Centreline node off the centreline: ${SPINE_LOCAL_ID}`;
  const outline = [];
  for (const node of PERIMETER) {
    const position = at(node.id);
    if (!position) return `Missing node: ${node.id}`;
    const side = sideOf(node);
    if (side === 0 && position.x !== 0)
      return `Centreline node off the centreline: ${node.id}`;
    if (side !== 0 && position.x * side < MIRROR_X_MIN)
      return `Mirrored node too near the centreline or across it: ${node.id}`;
    const twin = node.mirror && at(node.mirror);
    if (
      twin &&
      (twin.x !== -position.x || twin.y !== position.y || twin.z !== position.z)
    )
      return `Mirror twins differ: ${node.id}`;
    outline.push(position);
  }
  for (let i = 0; i < outline.length; i++) {
    const a = outline[(i + 1) % outline.length];
    const b = outline[i];
    const area =
      (a.x - spine.x) * (b.y - spine.y) - (a.y - spine.y) * (b.x - spine.x);
    if (!(area > 0))
      return `Face folds or collapses: ${PERIMETER[i].id}-${PERIMETER[(i + 1) % outline.length].id}`;
  }
  return null;
}

// Every node: the perimeter in outline order, then the spine vertex, each at
// its position. Positions must make a valid body.
export function bodyNodes(
  positions?: NodePositions,
  objectId = PRIMARY_BODY_ID,
): ModelNode[] {
  const parsed = nodePositionsSchema.parse(
    positions ?? seedPositions(DEFAULT_SHOULDER_WIDTH, objectId),
  );
  const problem = shapeProblem(parsed, objectId);
  if (problem) throw new RangeError(problem);
  const node = (local: string, mirror: string | null): ModelNode => ({
    id: scoped(objectId, local),
    objectId,
    mirror: mirror && scoped(objectId, mirror),
    ...parsed[scoped(objectId, local)],
  });
  return [
    ...PERIMETER.map(({ id, mirror }) => node(id, mirror)),
    node(SPINE_LOCAL_ID, null),
  ];
}

// The plan outline of a body's nodes, in perimeter order.
export function outlineOf(
  nodes: readonly ModelNode[],
  objectId = PRIMARY_BODY_ID,
): CadPoint2D[] {
  return nodes
    .filter((node) => node.objectId === objectId)
    .slice(0, PERIMETER.length)
    .map(({ x, y }) => ({ x, y }));
}

// One face per perimeter edge, fanned from the spine node. Each vertex is its
// node's position, so shading follows every node.
export function bodyFaces(
  positions?: NodePositions,
  objectId = PRIMARY_BODY_ID,
): ModelFace[] {
  return facesOf(bodyNodes(positions, objectId), objectId);
}

function facesOf(nodes: readonly ModelNode[], objectId: string): ModelFace[] {
  const vertex = ({ x, y, z }: ModelNode) => ({ x, y, z });
  const ridge = vertex(nodes[PERIMETER.length]);
  const outline = nodes.slice(0, PERIMETER.length).map(vertex);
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

// The model's elements by kind, in stable order.
export function buildModel(
  positions?: NodePositions,
  objectId = PRIMARY_BODY_ID,
): Model {
  const nodes = bodyNodes(positions, objectId);
  return {
    nodes,
    faces: facesOf(nodes, objectId),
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
  // Faces are painted in model order: the last containing face is on top.
  for (let i = faces.length - 1; i >= 0; i--) {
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

// Plan and relief bounds of a set of points; a point without `z` is at the
// baseline.
export function bodyBounds(
  points: readonly (CadPoint2D & { z?: number })[],
): BodyBounds {
  const zs = points.map((p) => p.z ?? 0);
  if (
    !points.length ||
    ![...points.flatMap((p) => [p.x, p.y]), ...zs].every(Number.isFinite)
  )
    throw new RangeError("Bounds require a non-empty set of finite points");
  const normalize = (n: number) => (n === 0 ? 0 : n);
  const minX = normalize(Math.min(...points.map((p) => p.x)));
  const maxX = normalize(Math.max(...points.map((p) => p.x)));
  const minY = normalize(Math.min(...points.map((p) => p.y)));
  const maxY = normalize(Math.max(...points.map((p) => p.y)));
  const minZ = normalize(Math.min(...zs));
  const maxZ = normalize(Math.max(...zs));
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
