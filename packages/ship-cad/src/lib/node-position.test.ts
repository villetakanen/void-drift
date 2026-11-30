import { describe, expect, it } from "vitest";
import { assessAddFace } from "./add-face";
import { seedModel } from "./body";
import type { Model, NodeAxis } from "./model-schema";
import { modelProblem } from "./model-validity";
import { readout, setNodeAxis } from "./node-position";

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
    expect(at(set(["nose"], "z", 1.3), "nose").z).toBe(1.5);
    expect(at(set(["nose"], "z", 99), "nose").z).toBe(12);
    expect(at(set(["nose"], "z", -99), "nose").z).toBe(-12);
    expect(at(set(["nose"], "y", -99), "nose").y).toBe(-32);
    expect(at(set(["port-shoulder"], "x", 99), "port-shoulder").x).toBe(-28);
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
    for (let i = 0; i < 30; i++)
      model = set(["spine"], "z", at(model, "spine").z + 0.5, model);
    expect(at(model, "spine").z).toBe(12);
    for (let i = 0; i < 60; i++)
      model = set(["spine"], "z", at(model, "spine").z - 0.5, model);
    expect(at(model, "spine").z).toBe(-12);
  });

  it("rejects X on a centreline node, unknown nodes and non-finite values", () => {
    expect(() => set(["nose"], "x", 3)).toThrow(RangeError);
    expect(() => set(["missing"], "z", 1)).toThrow(RangeError);
    expect(() => set(["nose"], "z", Number.NaN)).toThrow(RangeError);
  });

  it("snaps an edit to the step from a height that is off it", () => {
    const off = moved(seed, { [id("spine")]: { x: 0, y: 0, z: 3.12 } });
    expect(modelProblem(off)).toBeNull();
    expect(at(set(["spine"], "z", 3.3, off), "spine").z).toBe(3.5);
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
