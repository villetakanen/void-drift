import { z } from "zod";
import { colormaps, shipColors } from "./colormaps";
import { curveControl } from "./curve-outline";
import type {
  CockpitPart,
  MeshPart,
  Model,
  ModelFace,
  ModelNode,
  Panel,
  Vertex,
} from "./model-schema";
import { DEFAULT_LIGHT, type Light } from "./model-schema";
import type { FaceVertex, OutlinePoint } from "./outline";

// Facts derived from the stored model. Nothing here is stored or saved; each is
// recomputed from the model's nodes, faces, panels and parts.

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
type FacetSettings = Pick<Light, "response" | "contrast">;

// A face with its derived facts, for drawing, previews and hit-testing.
export type ResolvedFace = {
  id: string;
  mesh: string;
  nodes: ModelFace["nodes"];
  vertices: [FaceVertex, FaceVertex, FaceVertex];
  // Unit surface normal; outward faces have z > 0.
  normal: Vertex;
  // The side of the centreline the face's centroid is on.
  side: "port" | "starboard" | "centre";
  // The facet class under the design's light: 0 brightest to 10 darkest.
  automaticShade: number;
  shade: number;
  color: string;
};

// CAD bearings run clockwise from -y. Preserve the exact historic vector on
// migration/reset, and make overhead independent of the stored bearing.
export function lightVector({ direction, elevation }: Light): Vertex {
  if (
    direction === DEFAULT_LIGHT.direction &&
    elevation === DEFAULT_LIGHT.elevation
  )
    return { x: -2 / 3, y: -1 / 3, z: 2 / 3 };
  if (elevation === 90) return { x: 0, y: 0, z: 1 };
  const bearing = (direction * Math.PI) / 180;
  const pitch = (elevation * Math.PI) / 180;
  const horizontal = Math.cos(pitch);
  return {
    x: horizontal * Math.sin(bearing),
    y: -horizontal * Math.cos(bearing),
    z: Math.sin(pitch),
  };
}

export function meshesOf(model: Model): MeshPart[] {
  return model.parts.filter((part) => part.kind === "mesh");
}

export function cockpitsOf(model: Model): CockpitPart[] {
  return model.parts.filter((part) => part.kind === "cockpit");
}

export function nodeIndex(model: Model): Map<string, ModelNode> {
  return new Map(model.nodes.map((node) => [node.id, node]));
}

// A flat face at any height gets the middle step.
export function shadeOf(
  vertices: readonly [Vertex, Vertex, Vertex],
  light: Vertex,
  settings: FacetSettings = {},
): {
  normal: Vertex;
  shade: number;
  color: (typeof shipColors)[number];
} {
  const [a, b, c] = vertices;
  const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const ac = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
  return shadeOfNormal(
    {
      x: ab.y * ac.z - ab.z * ac.y,
      y: ab.z * ac.x - ab.x * ac.z,
      z: ab.x * ac.y - ab.y * ac.x,
    },
    light,
    settings,
  );
}

// The shade step and colour of a surface facing along a normal of any length.
function shadeOfNormal(
  n: Vertex,
  light: Vertex,
  settings: FacetSettings = {},
): {
  normal: Vertex;
  shade: number;
  color: (typeof shipColors)[number];
} {
  const length = Math.hypot(n.x, n.y, n.z);
  // Adding zero turns -0 into 0.
  const normal = {
    x: n.x / length + 0,
    y: n.y / length + 0,
    z: n.z / length + 0,
  };
  const dot = normal.x * light.x + normal.y * light.y + normal.z * light.z;
  // Subtract the flat normal's dot product so the baseline is the middle step.
  const last = shipColors.length - 1;
  const middle = last / 2;
  let response = dot - light.z;
  if (settings.response === "balanced" && response > 0)
    response /= Math.max(1 / 3, 1 - light.z);
  const shade = Math.min(
    last,
    Math.max(
      0,
      Math.round(
        middle - middle * response * ((settings.contrast ?? 100) / 100),
      ),
    ),
  );
  return { normal, shade, color: shipColors[shade] };
}

// A face with its vertex positions, normal, side, shade step and colour. Its
// nodes must be in the index. A face of a panel takes its panel's `plane`, so
// every face of the panel gets one normal and one shade step whatever float
// noise their own triangles carry.
export function resolveFace(
  face: ModelFace,
  nodes: ReadonlyMap<string, ModelNode>,
  light: Vertex,
  plane: { a: number; b: number } | null = null,
  settings: FacetSettings = {},
): ResolvedFace {
  const vertices = face.nodes.map((id) => {
    const node = nodes.get(id);
    if (!node) throw new RangeError(`Unknown node: ${id}`);
    return { x: node.x, y: node.y, z: node.z };
  }) as ResolvedFace["vertices"];
  // The plane z = ax + by + c faces up along (-a, -b, 1).
  const { normal, shade: automaticShade } = plane
    ? shadeOfNormal({ x: -plane.a, y: -plane.b, z: 1 }, light, settings)
    : shadeOf(vertices, light, settings);
  for (const curve of face.curves ?? []) {
    const i = face.nodes.findIndex(
      (id, j) =>
        [curve.smooth, curve.corner].includes(id) &&
        [curve.smooth, curve.corner].includes(face.nodes[(j + 1) % 3]),
    );
    const all = [...nodes.values()];
    const a = vertices[i];
    const n = plane ? shadeOf(vertices, light, settings).normal : normal;
    const onPlane = (second: boolean) => {
      const control = curveControl(curve, all, second);
      control.z =
        a.z - ((control.x - a.x) * n.x + (control.y - a.y) * n.y) / n.z;
      return control;
    };
    const reverse = !!curve.second && face.nodes[i] !== curve.smooth;
    a.control = onPlane(reverse);
    if (curve.second) a.control2 = onPlane(!reverse);
  }
  const shade = Math.min(
    10,
    Math.max(0, automaticShade + (face.shadeAdjustment ?? 0)),
  );
  const centroidX = (vertices[0].x + vertices[1].x + vertices[2].x) / 3;
  return {
    id: face.id,
    mesh: face.mesh,
    nodes: face.nodes,
    vertices,
    side: centroidX < 0 ? "port" : centroidX > 0 ? "starboard" : "centre",
    normal,
    automaticShade,
    shade,
    color: shipColors[shade],
  };
}

// Every face of the model, or of one mesh, resolved, in the model's order. The
// faces of a flat panel share its plane's normal and shade step.
export function resolveFaces(model: Model, mesh?: string): ResolvedFace[] {
  const light = lightVector(model.light);
  const nodes = nodeIndex(model);
  const planes = new Map<string, { a: number; b: number }>();
  for (const panel of model.panels) {
    const plane = flatPlane(model, panel, nodes);
    if (plane) for (const id of panel.faces) planes.set(id, plane);
  }
  const ramps = new Map(
    meshesOf(model).map((part) => [part.id, colormaps[part.colormap].colors]),
  );
  return model.faces
    .filter((face) => mesh === undefined || face.mesh === mesh)
    .map((face) => {
      const resolved = resolveFace(
        face,
        nodes,
        light,
        planes.get(face.id) ?? null,
        model.light,
      );
      const ramp = ramps.get(face.mesh);
      return ramp ? { ...resolved, color: ramp[resolved.shade] } : resolved;
    });
}

// Resolved faces grouped for filling as one shape: each panel's faces at the
// place of its first face, every other face alone. Filling a panel as one
// path leaves no anti-aliased seam between its faces, so it draws no inner
// edge.
export function fillGroups(
  model: Model,
  faces: readonly ResolvedFace[],
): ResolvedFace[][] {
  const groups: ResolvedFace[][] = [];
  const panelOf = new Map<string, Panel>();
  for (const panel of model.panels)
    for (const id of panel.faces) if (!panelOf.has(id)) panelOf.set(id, panel);
  const ofPanel = new Map<Panel, ResolvedFace[]>();
  for (const face of faces) {
    const panel = panelOf.get(face.id);
    if (!panel) {
      groups.push([face]);
      continue;
    }
    const group = ofPanel.get(panel);
    if (group) group.push(face);
    else {
      const started = [face];
      ofPanel.set(panel, started);
      groups.push(started);
    }
  }
  return groups;
}

// The node across the centreline; a centreline node stands for itself.
function acrossOf(model: Model): (id: string) => string {
  const nodes = nodeIndex(model);
  return (id) => nodes.get(id)?.mirror ?? id;
}

// A face's twin with the node mirror map already built.
function twinOf(
  model: Model,
  faceId: string,
  across: (id: string) => string,
): string | null {
  const face = model.faces.find((f) => f.id === faceId);
  if (!face) return null;
  const twinNodes = face.nodes.map(across);
  return (
    model.faces.find((f) => f.mesh === face.mesh && sameSet(f.nodes, twinNodes))
      ?.id ?? null
  );
}

const sameSet = (a: readonly string[], b: readonly string[]) => {
  const set = new Set(a);
  return set.size === new Set(b).size && b.every((id) => set.has(id));
};

// A face's mirror twin: the face of the same mesh whose nodes are the twins of
// its nodes. A face may be its own twin; null when it has none or is unknown.
export function faceTwin(model: Model, faceId: string): string | null {
  return twinOf(model, faceId, acrossOf(model));
}

// The panel holding a face, or null.
export function panelOfFace(model: Model, faceId: string): Panel | null {
  return model.panels.find((panel) => panel.faces.includes(faceId)) ?? null;
}

// A node's panels: the panels of the faces it is a vertex of.
export function panelsOfNode(model: Model, nodeId: string): Panel[] {
  const faces = new Set(
    model.faces.filter((f) => f.nodes.includes(nodeId)).map((f) => f.id),
  );
  return model.panels.filter((panel) =>
    panel.faces.some((id) => faces.has(id)),
  );
}

// A panel's twin panel: the model's panel made of its faces' mirror twins. It
// is the panel itself when the panel holds each of its faces' twins. Null when
// a face has no twin or no panel holds exactly the twins.
export function twinPanel(model: Model, panel: Panel): Panel | null {
  const across = acrossOf(model);
  const twins = panel.faces.map((id) => twinOf(model, id, across));
  if (twins.some((id) => id === null)) return null;
  return (
    model.panels.find((other) => sameSet(other.faces, twins as string[])) ??
    null
  );
}

// The nodes of a panel's faces, each once, in the model's node order.
export function panelNodes(model: Model, panel: Panel): ModelNode[] {
  const faces = new Set(panel.faces);
  const ids = new Set(
    model.faces.filter((f) => faces.has(f.id)).flatMap((f) => f.nodes),
  );
  return model.nodes.filter((node) => ids.has(node.id));
}

// A panel's plane `z = ax + by + c`, through the nodes of its first face in
// model face order, so the order a panel lists its faces in never changes it.
// Null when the panel has no known face or that face is degenerate in plan.
export function panelPlane(
  model: Model,
  panel: Panel,
  nodes: ReadonlyMap<string, ModelNode> = nodeIndex(model),
): { a: number; b: number; c: number } | null {
  const members = new Set(panel.faces);
  const face = model.faces.find((f) => members.has(f.id));
  if (!face) return null;
  const points = face.nodes.map((id) => nodes.get(id));
  if (points.some((p) => !p)) return null;
  const [p, q, r] = points as ModelNode[];
  const det = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  if (Math.abs(det) < 1e-12) return null;
  const a = ((q.z - p.z) * (r.y - p.y) - (q.y - p.y) * (r.z - p.z)) / det;
  const b = ((q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x)) / det;
  // Adding zero turns -0 into 0.
  return { a: a + 0, b: b + 0, c: p.z - a * p.x - b * p.y + 0 };
}

// The height tolerance within which a node counts as on its panel's plane.
export const PLANE_TOLERANCE = 1e-6;

// The panel's plane when every node of the panel lies in it, else null.
function flatPlane(
  model: Model,
  panel: Panel,
  nodes: ReadonlyMap<string, ModelNode>,
): { a: number; b: number; c: number } | null {
  const plane = panelPlane(model, panel, nodes);
  if (!plane) return null;
  const flat = panelNodes(model, panel).every(
    (node) =>
      Math.abs(plane.a * node.x + plane.b * node.y + plane.c - node.z) <=
      PLANE_TOLERANCE,
  );
  return flat ? plane : null;
}

// True when every node of the panel lies in its plane.
export function isPanelFlat(model: Model, panel: Panel): boolean {
  return flatPlane(model, panel, nodeIndex(model)) !== null;
}

// A mesh's plan outlines: the loops of its boundary edges, an edge used by one
// face only. Each loop starts at its earliest node in model order and follows
// the faces' winding backwards, so the seeded mesh's outline is its perimeter
// from the nose.
export function meshOutlines(model: Model, mesh: string): OutlinePoint[][] {
  const faces = model.faces.filter((face) => face.mesh === mesh);
  const edges = new Set<string>();
  const key = (from: string, to: string) => JSON.stringify([from, to]);
  for (const face of faces)
    for (let i = 0; i < 3; i++)
      edges.add(key(face.nodes[i], face.nodes[(i + 1) % 3]));
  // Boundary edges, walked from each edge's end to its start.
  const next = new Map<string, string[]>();
  for (const face of faces)
    for (let i = 0; i < 3; i++) {
      const from = face.nodes[i];
      const to = face.nodes[(i + 1) % 3];
      if (edges.has(key(to, from))) continue;
      next.set(to, [...(next.get(to) ?? []), from]);
    }
  const nodes = nodeIndex(model);
  const controls = new Map<
    string,
    Pick<OutlinePoint, "control" | "control2">
  >();
  for (const face of faces)
    for (const curve of face.curves ?? []) {
      const control = curveControl(curve, model.nodes);
      const control2 = curve.second
        ? curveControl(curve, model.nodes, true)
        : undefined;
      controls.set(key(curve.smooth, curve.corner), { control, control2 });
      controls.set(
        key(curve.corner, curve.smooth),
        control2 ? { control: control2, control2: control } : { control },
      );
    }
  const loops: OutlinePoint[][] = [];
  for (const start of model.nodes) {
    while (next.get(start.id)?.length) {
      const loop: OutlinePoint[] = [];
      let at = start.id;
      for (;;) {
        const node = nodes.get(at);
        const out = next.get(at);
        if (!node || !out?.length) break;
        const control = controls.get(key(at, out[0]));
        loop.push({ x: node.x, y: node.y, ...control });
        at = out.shift() as string;
        if (at === start.id) break;
      }
      if (loop.length) loops.push(loop);
    }
  }
  return loops;
}
