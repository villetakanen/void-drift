import {
  type Model,
  type ModelFace,
  type ModelNode,
  modelElements,
  type Vertex,
} from "./model-schema";
import { validateModel } from "./model-validity";

export type SplitEdge = readonly [string, string];
export type SplitCut = { face: string; from: Vertex; to: Vertex };
export type SplitPreview =
  | { ok: false; edge: SplitEdge; mirrorEdge: SplitEdge | null; reason: string }
  | {
      ok: true;
      edge: SplitEdge;
      mirrorEdge: SplitEdge | null;
      t: number;
      point: Vertex;
      mirrorPoint: Vertex | null;
      cuts: SplitCut[];
      model: Model;
    };

const sameEdge = (a: SplitEdge, b: SplitEdge) =>
  (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);

export function listSplitEdges(model: Model): SplitEdge[] {
  const edges: SplitEdge[] = [];
  for (const face of model.faces)
    for (let i = 0; i < 3; i++) {
      const edge: SplitEdge = [face.nodes[i], face.nodes[(i + 1) % 3]];
      if (!edges.some((other) => sameEdge(edge, other))) edges.push(edge);
    }
  return edges;
}

function appendRun<T extends { mesh: string }>(
  model: Model,
  items: T[],
  mesh: string,
  added: T[],
): T[] {
  const order = model.parts
    .filter((part) => part.kind === "mesh")
    .map((part) => part.id);
  const at = items.findIndex(
    (item) => order.indexOf(item.mesh) > order.indexOf(mesh),
  );
  const index = at < 0 ? items.length : at;
  return [...items.slice(0, index), ...added, ...items.slice(index)];
}

// aimedRatio is measured from edge[0] to edge[1]. The token must be fresh
// across the model's history, and reused between preview and execution.
export function previewSplitEdge(
  model: Model,
  edge: SplitEdge,
  aimedRatio: number,
  token: string,
): SplitPreview {
  if (!Number.isFinite(aimedRatio) || !token)
    throw new RangeError("A finite aim and fresh identity token are required");
  const edges = listSplitEdges(model);
  const target = edges.find((item) => sameEdge(item, edge));
  if (!target) throw new RangeError("Unknown edge");
  const nodes = new Map(model.nodes.map((node) => [node.id, node]));
  const get = (id: string) => nodes.get(id) as ModelNode;
  const mirror = (id: string) => get(id).mirror ?? id;
  const mirrored: SplitEdge = [mirror(target[0]), mirror(target[1])];
  const mirrorTarget = edges.find((item) => sameEdge(item, mirrored));
  const distinct = !sameEdge(target, mirrored);
  const mirrorEdge = distinct && mirrorTarget ? mirrorTarget : null;
  const refuse = (reason: string): SplitPreview => ({
    ok: false,
    edge: target,
    mirrorEdge,
    reason,
  });
  if (
    model.faces.some((face) =>
      face.curves?.some(({ smooth, corner, guide, second }) =>
        [target, mirrored].some(
          (side) =>
            sameEdge(side, [smooth, corner]) ||
            sameEdge(side, [smooth, guide]) ||
            (second && sameEdge(side, [corner, second.guide])),
        ),
      ),
    )
  )
    return refuse("Straighten the curve before splitting its edge or guide.");
  const first =
    mirrorTarget && edges.indexOf(mirrorTarget) < edges.indexOf(target)
      ? mirrorTarget
      : target;
  const endpoints = first.map(get);
  const lock = endpoints.find((node) => node.edgeLock)?.edgeLock;
  const anchors: SplitEdge = lock ? [lock.start, lock.end] : first;
  const a = get(anchors[0]);
  const b = get(anchors[1]);
  const ratio = (node: ModelNode): number | null => {
    const d = [b.x - a.x, b.y - a.y, b.z - a.z];
    const p = [node.x - a.x, node.y - a.y, node.z - a.z];
    const length = d.reduce((sum, v) => sum + v * v, 0);
    if (!length) return null;
    const t = p.reduce((sum, v, i) => sum + v * d[i], 0) / length;
    if (
      t < -1e-6 ||
      t > 1 + 1e-6 ||
      p.some((v, i) => Math.abs(v - t * d[i]) > 1e-6)
    )
      return null;
    return t;
  };
  const r = endpoints.map(ratio);
  if (
    r[0] === null ||
    r[1] === null ||
    endpoints.some(
      (n) =>
        n.edgeLock && !sameEdge([n.edgeLock.start, n.edgeLock.end], anchors),
    )
  )
    return refuse("This edge leaves its anchor segment.");
  // Convert the aimed edge's orientation to the canonical edge orientation.
  const aimStart = first === target ? edge[0] : mirror(edge[0]);
  const aimed =
    aimStart === first[0]
      ? r[0] + aimedRatio * (r[1] - r[0])
      : r[1] + aimedRatio * (r[0] - r[1]);
  const low = Math.min(r[0], r[1]);
  const high = Math.max(r[0], r[1]);
  const candidates = Array.from({ length: 19 }, (_, i) => (i + 1) / 20)
    .filter((t) => t > low + 1e-9 && t < high - 1e-9)
    .sort((x, y) => {
      const difference = Math.abs(x - aimed) - Math.abs(y - aimed);
      return Math.abs(difference) < 1e-12 ? y - x : difference;
    });
  if (!candidates.length)
    return refuse("No on-step position fits between these endpoints.");
  const used = new Set(modelElements(model).map((item) => item.id));
  const mesh = a.mesh;
  const pointAt = (start: ModelNode, end: ModelNode, t: number): Vertex => ({
    x: start.x + t * (end.x - start.x),
    y: start.y + t * (end.y - start.y),
    z: start.z + t * (end.z - start.z),
  });
  for (const t of candidates) {
    let serial = 0;
    const id = () => {
      const next = `${mesh}/${token}/${++serial}`;
      if (used.has(next))
        throw new RangeError(`Identity already in use: ${next}`);
      return next;
    };
    const canonicalPoint = pointAt(a, b, t);
    const centre = !distinct;
    const nodeId = id();
    const twinId = centre ? null : id();
    const added: ModelNode[] = [
      {
        id: nodeId,
        mesh,
        ...canonicalPoint,
        mirror: twinId,
        edgeLock: { start: a.id, end: b.id, t },
      },
    ];
    if (twinId)
      added.push({
        id: twinId,
        mesh,
        x: -canonicalPoint.x,
        y: canonicalPoint.y,
        z: canonicalPoint.z,
        mirror: nodeId,
        edgeLock: { start: mirror(a.id), end: mirror(b.id), t },
      });
    const replacements = new Map<string, ModelFace[]>();
    const cuts: SplitCut[] = [];
    for (const face of model.faces) {
      let index = -1;
      let isTwin = false;
      for (let i = 0; i < 3; i++) {
        const side: SplitEdge = [face.nodes[i], face.nodes[(i + 1) % 3]];
        if (sameEdge(side, first)) {
          index = i;
          break;
        }
        if (distinct && sameEdge(side, [mirror(first[0]), mirror(first[1])])) {
          index = i;
          isTwin = true;
          break;
        }
      }
      if (index < 0) continue;
      const splitId = isTwin ? (twinId as string) : nodeId;
      const [u, v, opposite] = [
        face.nodes[index],
        face.nodes[(index + 1) % 3],
        face.nodes[(index + 2) % 3],
      ];
      const attributes = {
        mesh: face.mesh,
        ...(face.shadeAdjustment === undefined
          ? {}
          : { shadeAdjustment: face.shadeAdjustment }),
      };
      const halves: ModelFace[] = [
        { ...attributes, id: id(), nodes: [u, splitId, opposite] },
        { ...attributes, id: id(), nodes: [splitId, v, opposite] },
      ];
      for (const curve of face.curves ?? []) {
        const owner = halves.find(
          (half) =>
            half.nodes.includes(curve.smooth) &&
            half.nodes.includes(curve.corner),
        );
        if (!owner) return refuse("This split would break a curved boundary.");
        owner.curves ??= [];
        owner.curves.push(curve);
      }
      replacements.set(face.id, halves);
      cuts.push({
        face: face.id,
        from: isTwin ? added[1] : added[0],
        to: get(opposite),
      });
    }
    const panels = model.panels.map((panel) => ({
      ...panel,
      faces: panel.faces.flatMap(
        (face) => replacements.get(face)?.map((f) => f.id) ?? [face],
      ),
    }));
    const linked = new Set(model.panels.flatMap((panel) => panel.faces));
    for (const [face, halves] of replacements)
      if (!linked.has(face))
        panels.push({ faces: halves.map((half) => half.id) });
    const next: Model = {
      ...model,
      nodes: appendRun(model, model.nodes, mesh, added),
      faces: appendRun(
        model,
        model.faces.filter((face) => !replacements.has(face.id)),
        mesh,
        [...replacements.values()].flat(),
      ),
      panels,
    };
    if (!validateModel(next).valid) continue;
    const targetCanonical = first === target;
    return {
      ok: true,
      edge: target,
      mirrorEdge,
      t,
      point: targetCanonical ? added[0] : added[1],
      mirrorPoint: mirrorEdge ? (targetCanonical ? added[1] : added[0]) : null,
      cuts,
      model: next,
    };
  }
  return refuse("This split would make the model invalid.");
}

export const splitEdge = previewSplitEdge;
