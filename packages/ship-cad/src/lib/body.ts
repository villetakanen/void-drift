import { z } from "zod";
import type { BodyBounds, CadPoint2D, ResolvedFace } from "./model";
import {
  CURRENT_MODEL_VERSION,
  DEFAULT_HEIGHT,
  FIRST_MESH_NAME,
  MIRROR_X_MIN,
  type Model,
  type ModelFace,
  type ModelNode,
  NEW_DESIGN_LIGHT,
  X_MAX,
} from "./model-schema";

// The seeded body's shoulder distance from the centreline and row.
export const DEFAULT_SHOULDER_WIDTH = 14;
export const SHOULDER_Y = 0;

// A seed shoulder distance: any distance a mirrored node may take.
export const shoulderWidthSchema = z
  .number()
  .finite()
  .min(MIRROR_X_MIN)
  .max(X_MAX);

// Identity of the seeded mesh.
export const PRIMARY_BODY_ID = "body";

// A node's or face's identity: its mesh's identity joined to a name unique in
// that mesh. Nothing may parse the result.
const scoped = (mesh: string, name: string) => `${mesh}/${name}`;

// The seeded mesh's perimeter nodes in outline order, nose first. Only the
// paired shoulders depend on the seed shoulder width.
const PERIMETER = [
  { name: "nose", mirror: null, at: () => ({ x: 0, y: -24 }) },
  {
    name: "port-shoulder",
    mirror: "starboard-shoulder",
    at: (w: number) => ({ x: -w, y: SHOULDER_Y }),
  },
  {
    name: "port-wing-tip",
    mirror: "starboard-wing-tip",
    at: () => ({ x: -7, y: 13 }),
  },
  {
    name: "port-wing-root",
    mirror: "starboard-wing-root",
    at: () => ({ x: -4, y: 13 }),
  },
  {
    name: "port-transom",
    mirror: "starboard-transom",
    at: () => ({ x: -4, y: 20 }),
  },
  { name: "transom-centre", mirror: null, at: () => ({ x: 0, y: 20 }) },
  {
    name: "starboard-transom",
    mirror: "port-transom",
    at: () => ({ x: 4, y: 20 }),
  },
  {
    name: "starboard-wing-root",
    mirror: "port-wing-root",
    at: () => ({ x: 4, y: 13 }),
  },
  {
    name: "starboard-wing-tip",
    mirror: "port-wing-tip",
    at: () => ({ x: 7, y: 13 }),
  },
  {
    name: "starboard-shoulder",
    mirror: "port-shoulder",
    at: (w: number) => ({ x: w, y: SHOULDER_Y }),
  },
] as const;

// The centreline vertex every seeded face shares, abeam of the shoulders.
const SPINE = "spine";

// The seeded faces, each with its own name and three nodes in outward +z
// winding: the spine, then a perimeter edge reversed. Every face shares the
// spine.
const SEED_FACES: readonly { name: string; nodes: [string, string, string] }[] =
  [
    {
      name: "face:nose:port-shoulder",
      nodes: [SPINE, "port-shoulder", "nose"],
    },
    {
      name: "face:port-shoulder:port-wing-tip",
      nodes: [SPINE, "port-wing-tip", "port-shoulder"],
    },
    {
      name: "face:port-wing-tip:port-wing-root",
      nodes: [SPINE, "port-wing-root", "port-wing-tip"],
    },
    {
      name: "face:port-wing-root:port-transom",
      nodes: [SPINE, "port-transom", "port-wing-root"],
    },
    {
      name: "face:port-transom:transom-centre",
      nodes: [SPINE, "transom-centre", "port-transom"],
    },
    {
      name: "face:transom-centre:starboard-transom",
      nodes: [SPINE, "starboard-transom", "transom-centre"],
    },
    {
      name: "face:starboard-transom:starboard-wing-root",
      nodes: [SPINE, "starboard-wing-root", "starboard-transom"],
    },
    {
      name: "face:starboard-wing-root:starboard-wing-tip",
      nodes: [SPINE, "starboard-wing-tip", "starboard-wing-root"],
    },
    {
      name: "face:starboard-wing-tip:starboard-shoulder",
      nodes: [SPINE, "starboard-shoulder", "starboard-wing-tip"],
    },
    {
      name: "face:starboard-shoulder:nose",
      nodes: [SPINE, "nose", "starboard-shoulder"],
    },
  ];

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

// The seeded model: one mirrored mesh, its perimeter nodes from the nose and
// then the spine, every node at the baseline, its faces fanned from the spine
// and no panels. A mesh identity other than the seed's gives the same shape
// under other identities.
export function seedModel(
  shoulderWidth = DEFAULT_SHOULDER_WIDTH,
  mesh = PRIMARY_BODY_ID,
): Model {
  const outline = bodyOutline(shoulderWidth);
  const nodes: ModelNode[] = [
    ...PERIMETER.map(({ name, mirror }, i) => ({
      id: scoped(mesh, name),
      mesh,
      ...outline[i],
      z: DEFAULT_HEIGHT,
      mirror: mirror && scoped(mesh, mirror),
    })),
    {
      id: scoped(mesh, SPINE),
      mesh,
      x: 0,
      y: SHOULDER_Y,
      z: DEFAULT_HEIGHT,
      mirror: null,
    },
  ];
  const faces: ModelFace[] = SEED_FACES.map(({ name, nodes }) => ({
    id: scoped(mesh, name),
    mesh,
    nodes: nodes.map((node) => scoped(mesh, node)) as ModelFace["nodes"],
  }));
  return {
    version: CURRENT_MODEL_VERSION,
    light: { ...NEW_DESIGN_LIGHT },
    parts: [
      { kind: "mesh", id: mesh, name: FIRST_MESH_NAME, colormap: "ship" },
    ],
    nodes,
    faces,
    panels: [],
  };
}

export function faceCentroid(face: ResolvedFace): CadPoint2D {
  const [a, b, c] = face.vertices;
  return { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
}

export function hitTestFace(
  faces: readonly ResolvedFace[],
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
