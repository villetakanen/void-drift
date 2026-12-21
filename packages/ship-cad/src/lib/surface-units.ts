import { panelOfFace } from "./model";
import type { Model, Vertex } from "./model-schema";

// Surface selection's units: a face that belongs to no panel, or all the faces
// of one panel. The selection still holds faces; these facts tell the editor
// which faces a click, a hover or a keyboard stop stands for. Derived from the
// model, never stored.

// The faces of a face's unit in model face order. A panel that is its own
// twin is one unit holding both sides; a twin panel is a unit of its own. An
// unknown face stands for itself.
export function surfaceUnit(model: Model, faceId: string): string[] {
  const panel = panelOfFace(model, faceId);
  if (!panel) return [faceId];
  const faces = new Set(panel.faces);
  return model.faces.filter((face) => faces.has(face.id)).map((f) => f.id);
}

export function adjustSurfaceShade(
  model: Model,
  faceId: string,
  command: "darker" | "auto" | "lighter",
): Model {
  const face = model.faces.find((candidate) => candidate.id === faceId);
  if (!face) return model;
  const current = face.shadeAdjustment ?? 0;
  const next =
    command === "auto"
      ? 0
      : Math.max(-10, Math.min(10, current + (command === "darker" ? 1 : -1)));
  if (next === current) return model;
  const members = new Set(surfaceUnit(model, faceId));
  return {
    ...model,
    faces: model.faces.map((member) => {
      if (!members.has(member.id)) return member;
      const { shadeAdjustment, ...rest } = member;
      return next ? { ...rest, shadeAdjustment: next } : rest;
    }),
  };
}

// The face a unit's keyboard stop is at: its first face in model face order.
export function unitStop(model: Model, faceId: string): string {
  return surfaceUnit(model, faceId)[0];
}

// The keyboard stops in model face order: one per unit, at its first face.
export function surfaceStops(model: Model): string[] {
  return model.faces
    .filter((face) => unitStop(model, face.id) === face.id)
    .map((face) => face.id);
}

// The stop `delta` stops from a face's unit, wrapping at the ends. A face the
// model does not have steps from the first stop.
export function stepStop(model: Model, faceId: string, delta: number): string {
  const stops = surfaceStops(model);
  const at = Math.max(0, stops.indexOf(unitStop(model, faceId))) + delta;
  return stops[((at % stops.length) + stops.length) % stops.length];
}

// An edge between two nodes, in the order the first face that has it lists
// them, with the faces that share it in model face order.
export type FaceEdge = { from: string; to: string; faces: string[] };

// An undirected edge's key. Identities are any non-empty strings, so the key
// is their JSON pair, never a join on a separator they may hold.
const edgeKey = (from: string, to: string) =>
  JSON.stringify(from < to ? [from, to] : [to, from]);

function edgesOf(model: Model): Map<string, FaceEdge> {
  const edges = new Map<string, FaceEdge>();
  for (const face of model.faces)
    for (let i = 0; i < 3; i++) {
      const from = face.nodes[i];
      const to = face.nodes[(i + 1) % 3];
      const key = edgeKey(from, to);
      const edge = edges.get(key);
      if (edge) edge.faces.push(face.id);
      else edges.set(key, { from, to, faces: [face.id] });
    }
  return edges;
}

// Whether two faces of one panel share the edge.
function isInner(model: Model, edge: FaceEdge): boolean {
  if (edge.faces.length !== 2) return false;
  const panel = panelOfFace(model, edge.faces[0]);
  return panel?.faces.includes(edge.faces[1]) ?? false;
}

// Every inner edge: an edge shared by two faces of one panel, each once.
export function innerEdges(model: Model): FaceEdge[] {
  return [...edgesOf(model).values()].filter((edge) => isInner(model, edge));
}

// Each face's edges that are not inner edges, keyed by face id. A face with no
// inner edge is absent.
export function outerEdgesOfPanelFaces(
  model: Model,
): Map<string, { from: string; to: string }[]> {
  const edges = edgesOf(model);
  const inner = new Set(
    [...edges.values()].filter((edge) => isInner(model, edge)),
  );
  const result = new Map<string, { from: string; to: string }[]>();
  for (const edge of inner) for (const face of edge.faces) result.set(face, []);
  for (const face of model.faces) {
    const outer = result.get(face.id);
    if (!outer) continue;
    for (let i = 0; i < 3; i++) {
      const from = face.nodes[i];
      const to = face.nodes[(i + 1) % 3];
      const key = edgeKey(from, to);
      const edge = edges.get(key);
      if (edge && !inner.has(edge)) outer.push({ from, to });
    }
  }
  return result;
}

// Bearings run clockwise from the bow, along the horizontal normal.
export function surfaceOrientation({ x, y, z }: Vertex) {
  const horizontal = Math.hypot(x, y);
  const tilt = Math.round((Math.atan2(horizontal, z) * 1800) / Math.PI) / 10;
  if (horizontal === 0) return { tilt, facing: "level" };
  const bearing =
    ((Math.round((Math.atan2(x, -y) * 1800) / Math.PI) + 3600) % 3600) / 10;
  const direction = [
    "bow",
    "starboard bow",
    "starboard",
    "starboard aft",
    "aft",
    "port aft",
    "port",
    "port bow",
  ][Math.round(bearing / 45) % 8];
  return { tilt: tilt || "<0.1", facing: `${direction} (${bearing}°)` };
}
