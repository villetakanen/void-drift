import { describe, expect, it } from "vitest";
import { assessAddFace } from "./add-face";
import { seedModel } from "./body";
import type { Model, NodeAxis } from "./model-schema";
import { modelProblem } from "./model-validity";
import {
  readout,
  setNodeAxis,
  setNodeSlide,
  unlockNodes,
} from "./node-position";
import { splitEdge } from "./split-edge";

const id = (local: string) => `body/${local}`;
const seed = seedModel();
const nodes = seed.nodes;
const set = (ids: string[], axis: NodeAxis, value: number, model = seed) =>
  setNodeAxis(model, ids.map(id), axis, value);
// A node's position in a model.
const at = (model: Model, local: string) => {
  const node = model.nodes.find((n) => n.id === id(local));
  if (!node) throw new Error(`No node ${local}`);
  return { x: node.x, y: node.y, z: node.z };
};
// The model with one node, and no other, moved.
const moved = (
  model: Model,
  changes: Record<string, { x: number; y: number; z: number }>,
): Model => ({
  ...model,
  nodes: model.nodes.map((node) =>
    changes[node.id] ? { ...node, ...changes[node.id] } : node,
  ),
});

describe("setNodeAxis", () => {
  it("sets one node's height and keeps every other coordinate", () => {
    const next = set(["nose"], "z", 3);
    expect(at(next, "nose")).toEqual({ ...at(seed, "nose"), z: 3 });
    next.nodes.forEach((node, i) => {
      // Every node keeps its identity and place in the order.
      expect(node.id).toBe(nodes[i].id);
      if (node.id !== id("nose")) expect(node).toBe(nodes[i]);
    });
    expect(next.faces).toBe(seed.faces);
    expect(next.parts).toBe(seed.parts);
  });

  it("moves a mirror twin with its node on every axis", () => {
    let next = set(["port-shoulder"], "z", 2);
    expect(at(next, "starboard-shoulder").z).toBe(2);
    next = set(["port-shoulder"], "x", 10, next);
    expect(at(next, "port-shoulder")).toEqual({ x: -10, y: 0, z: 2 });
    expect(at(next, "starboard-shoulder")).toEqual({ x: 10, y: 0, z: 2 });
    next = set(["port-wing-tip"], "y", 15, next);
    expect(at(next, "port-wing-tip")).toEqual({ x: -7, y: 15, z: 0 });
    expect(at(next, "starboard-wing-tip")).toEqual({ x: 7, y: 15, z: 0 });
  });

  it("sets nodes at different values to one shared value", () => {
    let next = set(["nose"], "z", 4);
    next = set(["port-shoulder"], "z", 1, next);
    next = set(["nose", "port-shoulder"], "z", 2.5, next);
    for (const local of ["nose", "port-shoulder", "starboard-shoulder"])
      expect(at(next, local).z).toBe(2.5);
    next = set(["port-shoulder", "port-wing-tip"], "x", 9);
    for (const local of ["shoulder", "wing-tip"]) {
      expect(at(next, `port-${local}`).x).toBe(-9);
      expect(at(next, `starboard-${local}`).x).toBe(9);
    }
    expect(at(next, "port-wing-tip").y).toBe(13);
  });

  it("applies the closest valid on-step value", () => {
    // Wing roots past the wing tips would fold the tip faces.
    const roots = set(["port-wing-root"], "x", 9);
    expect(at(roots, "port-wing-root").x).toBe(-6.75);
    expect(at(roots, "starboard-wing-root").x).toBe(6.75);
    expect(modelProblem(roots)).toBeNull();
    // A mirrored node stops 0.25 from the centreline on its own side.
    const transoms = set(["port-transom"], "x", 0);
    expect(at(transoms, "port-transom").x).toBe(-0.25);
    expect(at(transoms, "starboard-transom").x).toBe(0.25);
    // A mixed selection takes the closest value valid for all of them.
    const mixed = set(["port-wing-root", "port-shoulder"], "x", 9);
    expect(at(mixed, "port-wing-root").x).toBe(-6.75);
    expect(at(mixed, "port-shoulder").x).toBe(-6.75);
    expect(at(mixed, "starboard-shoulder").x).toBe(6.75);
    // Off-step and out-of-range requests snap and clamp.
    expect(at(set(["nose"], "z", 1.3), "nose").z).toBe(1.25);
    expect(at(set(["nose"], "z", 99), "nose").z).toBe(64);
    expect(at(set(["nose"], "z", -99), "nose").z).toBe(-64);
    expect(at(set(["nose"], "y", -99), "nose").y).toBe(-64);
    expect(at(set(["port-shoulder"], "x", 99), "port-shoulder").x).toBe(-64);
    expect(at(set(["port-shoulder"], "x", 10.1), "port-shoulder").x).toBe(-10);
  });

  it("stops an added face at legal edge contact rather than overlapping", () => {
    const added = assessAddFace(
      seed,
      "body",
      [
        { kind: "node", id: id("port-wing-tip") },
        { kind: "node", id: id("port-wing-root") },
        { kind: "position", x: -7, y: 17 },
      ],
      "overlap-test",
    );
    expect(added.ok).toBe(true);
    if (!added.ok) throw new Error("Face was refused");
    const node = added.points[2];
    const contact = setNodeAxis(added.model, [node], "x", 2);
    expect(contact.nodes.find((n) => n.id === node)?.x).toBe(-4);
    expect(modelProblem(contact)).toBeNull();
    const twin = contact.nodes.find((n) => n.id === node)?.mirror;
    if (!twin) throw new Error("Missing twin");
    const overlapping = moved(contact, {
      [node]: { x: -3.75, y: 17, z: 0 },
      [twin]: { x: 3.75, y: 17, z: 0 },
    });
    expect(modelProblem(overlapping)).toMatch(/Faces overlap/);
  });

  it("breaks a tie toward the nodes' current value", () => {
    // 10.125 lies halfway between 10 and 10.25.
    const down = set(["port-shoulder"], "x", 10.125);
    expect(at(down, "port-shoulder").x).toBe(-10.25);
    const fromLow = set(["port-shoulder"], "x", 6);
    expect(
      at(set(["port-shoulder"], "x", 10.125, fromLow), "port-shoulder").x,
    ).toBe(-10);
  });

  it("reaches both height limits in steps and no further", () => {
    let model = seed;
    for (let i = 0; i < 257; i++)
      model = set(["spine"], "z", at(model, "spine").z + 0.25, model);
    expect(at(model, "spine").z).toBe(64);
    for (let i = 0; i < 513; i++)
      model = set(["spine"], "z", at(model, "spine").z - 0.25, model);
    expect(at(model, "spine").z).toBe(-64);
  });

  it("rejects X on a centreline node, unknown nodes and non-finite values", () => {
    expect(() => set(["nose"], "x", 3)).toThrow(RangeError);
    expect(() => set(["missing"], "z", 1)).toThrow(RangeError);
    expect(() => set(["nose"], "z", Number.NaN)).toThrow(RangeError);
  });

  it("snaps an edit to the step from a height that is off it", () => {
    const off = moved(seed, { [id("spine")]: { x: 0, y: 0, z: 3.12 } });
    expect(modelProblem(off)).toBeNull();
    expect(at(set(["spine"], "z", 3.3, off), "spine").z).toBe(3.25);
  });

  it("keeps a panel flat by moving the fewest other heights", () => {
    const panel = {
      faces: [
        id("face:nose:port-shoulder"),
        id("face:starboard-shoulder:nose"),
      ],
    };
    const linked = { ...seed, panels: [panel] };
    expect(modelProblem(linked)).toBeNull();
    // The panel's nodes are the nose, both shoulders and the spine.
    // Raising the nose tilts the panel fore and aft and keeps it flat.
    const nose = set(["nose"], "z", 3, linked);
    expect(at(nose, "nose").z).toBe(3);
    expect(at(nose, "spine").z).toBe(0);
    // Raising the shoulders raises the spine between them with them.
    const shoulders = set(["port-shoulder"], "z", 3, linked);
    expect(at(shoulders, "starboard-shoulder").z).toBe(3);
    expect(at(shoulders, "spine").z).toBe(3);
    expect(at(shoulders, "nose").z).toBe(0);
    expect(at(set(["port-wing-tip"], "z", 3, linked), "port-wing-tip").z).toBe(
      3,
    );
  });
});

describe("edge lock edits", () => {
  it("stops at the exact step before a neighbour", () => {
    const a = splitEdge(
      seed,
      [id("port-wing-tip"), id("port-wing-root")],
      0.4,
      "a",
    );
    if (!a.ok) throw new Error("First split refused");
    const lock = a.model.nodes.find((n) => n.id === id("a/1"))?.edgeLock;
    if (!lock) throw new Error("Missing lock");
    const b = splitEdge(a.model, [id("a/1"), lock.end], 0.25, "b");
    if (!b.ok) throw new Error("Second split refused");
    expect(a.t).toBe(0.6);
    expect(b.t).toBe(0.7);
    const next = setNodeSlide(b.model, [id("b/1")], 0.6);
    expect(next.nodes.find((n) => n.id === id("b/1"))?.edgeLock?.t).toBe(0.65);
  });

  it("does not swap mirrored locked nodes across the centreline", () => {
    const start = seed.nodes.find((n) => n.id === id("port-shoulder"));
    const end = seed.nodes.find((n) => n.id === id("starboard-shoulder"));
    if (!start || !end) throw new Error("Missing anchors");
    const base = {
      ...seed,
      faces: [],
      panels: [],
      nodes: seed.nodes.map((n) =>
        n.id === start.id
          ? { ...n, x: -10 }
          : n.id === end.id
            ? { ...n, x: 10 }
            : n,
      ),
    };
    const locked = [1, -1].map((side) => ({
      id: id(side === 1 ? "lock-a" : "lock-b"),
      mesh: start.mesh,
      mirror: id(side === 1 ? "lock-b" : "lock-a"),
      x: -5 * side,
      y: start.y,
      z: start.z,
      edgeLock: {
        start: side === 1 ? start.id : end.id,
        end: side === 1 ? end.id : start.id,
        t: 0.25,
      },
    }));
    const model = { ...base, nodes: [...base.nodes, ...locked] };
    const next = setNodeSlide(model, [id("lock-a")], 0.75);
    expect(next.nodes.find((n) => n.id === id("lock-a"))?.edgeLock?.t).toBe(
      0.45,
    );
  });
  it("sets multiple locked nodes to a shared slide value", () => {
    const a = splitEdge(seed, [id("nose"), id("port-shoulder")], 0.5, "a");
    if (!a.ok) throw new Error("First split refused");
    const b = splitEdge(
      a.model,
      [id("port-wing-root"), id("port-transom")],
      0.5,
      "b",
    );
    if (!b.ok) throw new Error("Second split refused");
    const next = setNodeSlide(b.model, [id("a/1"), id("b/1")], 0.6);
    for (const local of ["a/1", "a/2", "b/1", "b/2"])
      expect(
        next.nodes.find((n) => n.id === id(local))?.edgeLock?.t,
      ).toBeCloseTo(0.6);
    expect(modelProblem(next)).toBeNull();
  });

  it("clamps before a neighbouring locked node and steps onto the grid after unlock", () => {
    const a = splitEdge(seed, [id("nose"), id("port-shoulder")], 0.6, "a");
    if (!a.ok) throw new Error("First split refused");
    const lock = a.model.nodes.find((n) => n.id === id("a/1"))?.edgeLock;
    if (!lock) throw new Error("Missing lock");
    const b = splitEdge(a.model, [id("a/1"), lock.end], 0.5, "b");
    if (!b.ok) throw new Error("Second split refused");
    const next = setNodeSlide(b.model, [id("a/1")], 0.9);
    expect(
      next.nodes.find((n) => n.id === id("a/1"))?.edgeLock?.t,
    ).toBeLessThan(b.t);
    expect(modelProblem(next)).toBeNull();
    const unlocked = unlockNodes(a.model, [id("a/1")]);
    const before = unlocked.nodes.find((n) => n.id === id("a/1"));
    if (!before) throw new Error("Missing node");
    const edited = setNodeAxis(
      unlocked,
      [before.id],
      "x",
      Math.abs(before.x) + 0.25,
    );
    const after = edited.nodes.find((n) => n.id === before.id);
    expect(after?.x).not.toBe(before.x);
    expect(Math.abs((after?.x ?? 0) * 4) % 1).toBe(0);
    expect(modelProblem(edited)).toBeNull();
  });
  it("follows mirrored anchors on all axes, slides and unlocks without snapping", () => {
    const a = seed.nodes.find((n) => n.id === id("port-shoulder"));
    const b = seed.nodes.find((n) => n.id === id("port-wing-tip"));
    if (!a || !b) throw new Error("Missing anchors");
    const locked = ["port", "starboard"].map((side) => {
      const start = seed.nodes.find((n) => n.id === id(`${side}-shoulder`));
      const end = seed.nodes.find((n) => n.id === id(`${side}-wing-tip`));
      if (!start || !end) throw new Error("Missing anchors");
      return {
        id: id(`${side}-locked`),
        mesh: start.mesh,
        mirror: id(`${side === "port" ? "starboard" : "port"}-locked`),
        x: start.x + 0.3 * (end.x - start.x),
        y: start.y + 0.3 * (end.y - start.y),
        z: 0,
        edgeLock: { start: start.id, end: end.id, t: 0.3 },
      };
    });
    let model: Model = { ...seed, nodes: [...seed.nodes, ...locked] };
    expect(modelProblem(model)).toBeNull();
    for (const [axis, value] of [
      ["x", 12],
      ["y", 1],
      ["z", 2],
    ] as const)
      model = setNodeAxis(model, [a.id], axis, value);
    const start = model.nodes.find((n) => n.id === a.id);
    const end = model.nodes.find((n) => n.id === b.id);
    const follower = model.nodes.find((n) => n.id === id("port-locked"));
    if (!start || !end || !follower) throw new Error("Missing nodes");
    for (const axis of ["x", "y", "z"] as const)
      expect(follower[axis]).toBeCloseTo(
        start[axis] + 0.3 * (end[axis] - start[axis]),
      );
    model = setNodeSlide(model, [follower.id], 0.45);
    expect(
      model.nodes.find((n) => n.id === id("starboard-locked"))?.edgeLock?.t,
    ).toBeCloseTo(0.45);
    const before = model.nodes.map(({ x, y, z }) => ({ x, y, z }));
    model = unlockNodes(model, [follower.id]);
    expect(model.nodes.map(({ x, y, z }) => ({ x, y, z }))).toEqual(before);
    expect(
      model.nodes.find((n) => n.id === id("starboard-locked"))?.edgeLock,
    ).toBeUndefined();
    expect(modelProblem(model)).toBeNull();
  });
});

describe("position validity", () => {
  it("accepts the seed and rejects folds, wrong sides and broken twins", () => {
    expect(modelProblem(seed)).toBeNull();
    const fold = moved(seed, {
      [id("port-wing-root")]: { x: -9, y: 13, z: 0 },
      [id("starboard-wing-root")]: { x: 9, y: 13, z: 0 },
    });
    expect(modelProblem(fold)).toMatch(/folds/);
    // Swapped sides turn the shoulder faces over.
    const across = moved(seed, {
      [id("port-shoulder")]: { x: 14, y: 0, z: 0 },
      [id("starboard-shoulder")]: { x: -14, y: 0, z: 0 },
    });
    expect(modelProblem(across)).toMatch(/folds/);
    const twins = moved(seed, {
      [id("port-shoulder")]: { x: -10, y: 0, z: 0 },
    });
    expect(modelProblem(twins)).toMatch(/twins/);
    const offLine = moved(seed, { [id("nose")]: { x: 1, y: -24, z: 0 } });
    expect(modelProblem(offLine)).toMatch(/centreline/);
  });
});

describe("readout", () => {
  it("shows no value with no node", () => {
    expect(readout([], 0.5)).toEqual({ kind: "none" });
  });

  it("shows a single or shared value", () => {
    expect(readout([1.5], 0.5)).toEqual({ kind: "value", value: 1.5 });
    expect(readout([2, 2, 2], 0.5)).toEqual({ kind: "value", value: 2 });
  });

  it("shows Mixed at the mean snapped to the step, halves rounding up", () => {
    expect(readout([4, 1], 0.5)).toEqual({ kind: "mixed", value: 2.5 });
    expect(readout([4, 1, 1], 0.5)).toEqual({ kind: "mixed", value: 2 });
    expect(readout([2, 2.5], 0.5)).toEqual({ kind: "mixed", value: 2.5 });
    expect(readout([14, 7], 0.25)).toEqual({ kind: "mixed", value: 10.5 });
    expect(readout([0, 13], 0.25)).toEqual({ kind: "mixed", value: 6.5 });
    const nearZero = readout([0, -0.5], 0.5);
    expect(nearZero.kind === "mixed" && Object.is(nearZero.value, 0)).toBe(
      true,
    );
  });
});
