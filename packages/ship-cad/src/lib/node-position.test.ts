import { describe, expect, it } from "vitest";
import { bodyNodes, seedPositions, shapeProblem } from "./body";
import type { NodeAxis, NodePositions } from "./model-schema";
import { readout, setNodeAxis } from "./node-position";

const id = (local: string) => `body/${local}`;
const seed = seedPositions();
const nodes = bodyNodes(seed);
const set = (
  ids: string[],
  axis: NodeAxis,
  value: number,
  positions: NodePositions = seed,
) => setNodeAxis(bodyNodes(positions), positions, ids.map(id), axis, value);
const at = (positions: NodePositions, local: string) => positions[id(local)];

describe("setNodeAxis", () => {
  it("sets one node's height and keeps every other coordinate", () => {
    const next = set(["nose"], "z", 3);
    expect(at(next, "nose")).toEqual({ ...at(seed, "nose"), z: 3 });
    for (const node of nodes)
      if (node.id !== id("nose")) expect(next[node.id]).toEqual(seed[node.id]);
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
    expect(shapeProblem(roots)).toBeNull();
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
    let positions = seed;
    for (let i = 0; i < 30; i++)
      positions = set(
        ["spine"],
        "z",
        at(positions, "spine").z + 0.5,
        positions,
      );
    expect(at(positions, "spine").z).toBe(12);
    for (let i = 0; i < 60; i++)
      positions = set(
        ["spine"],
        "z",
        at(positions, "spine").z - 0.5,
        positions,
      );
    expect(at(positions, "spine").z).toBe(-12);
  });

  it("rejects X on a centreline node, unknown nodes and non-finite values", () => {
    expect(() => set(["nose"], "x", 3)).toThrow(RangeError);
    expect(() => set(["missing"], "z", 1)).toThrow(RangeError);
    expect(() => set(["nose"], "z", Number.NaN)).toThrow(RangeError);
  });
});

describe("shapeProblem", () => {
  it("accepts the seed and rejects folds, wrong sides and broken twins", () => {
    expect(shapeProblem(seed)).toBeNull();
    const fold = { ...seed, [id("port-wing-root")]: { x: -9, y: 13, z: 0 } };
    fold[id("starboard-wing-root")] = { x: 9, y: 13, z: 0 };
    expect(shapeProblem(fold)).toMatch(/folds/);
    const across = { ...seed, [id("port-shoulder")]: { x: 14, y: 0, z: 0 } };
    across[id("starboard-shoulder")] = { x: -14, y: 0, z: 0 };
    expect(shapeProblem(across)).toMatch(/centreline/);
    const twins = { ...seed, [id("port-shoulder")]: { x: -10, y: 0, z: 0 } };
    expect(shapeProblem(twins)).toMatch(/twins/);
    const offLine = { ...seed, [id("nose")]: { x: 1, y: -24, z: 0 } };
    expect(shapeProblem(offLine)).toMatch(/centreline/);
    expect(() => bodyNodes(fold)).toThrow(RangeError);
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
