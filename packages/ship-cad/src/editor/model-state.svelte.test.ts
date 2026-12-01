import { describe, expect, it, vi } from "vitest";
import { createSelectionState } from "../lib/selection";
import { listSplitEdges } from "../lib/split-edge";
import { ShipCadModelState } from "./model-state.svelte";
import { ShipCadSelection } from "./selection-state.svelte";

describe("Split Edge model commit", () => {
  it("prunes replaced faces, saves edits, and preserves selection on slide and unlock", () => {
    const saved = vi.fn();
    const state = new ShipCadModelState(
      () => selection.revalidate(),
      [],
      null,
      saved,
    );
    const selection = new ShipCadSelection(
      () => state.model,
      createSelectionState("surface"),
    );
    const face = state.model.faces[0];
    selection.replace([{ kind: "surface", id: face.id }]);
    const result = state.splitEdge(listSplitEdges(state.model)[0], 0.5);
    expect(result.ok).toBe(true);
    expect(selection.of("surface")).toEqual([]);
    expect(saved).toHaveBeenCalledOnce();
    const node = state.model.nodes.find((item) => item.edgeLock);
    if (!node) throw new Error("Split did not create a locked node");
    selection.setMode("node");
    selection.replace([{ kind: "node", id: node.id }]);
    state.setNodeSlide([node.id], 0.4);
    const moved = state.model.nodes.find((item) => item.id === node.id);
    expect(moved?.edgeLock?.t).toBeCloseTo(0.4);
    state.unlockNodes([node.id]);
    const unlocked = state.model.nodes.find((item) => item.id === node.id);
    expect(unlocked?.edgeLock).toBeUndefined();
    expect([unlocked?.x, unlocked?.y, unlocked?.z]).toEqual([
      moved?.x,
      moved?.y,
      moved?.z,
    ]);
    expect(selection.current).toEqual([{ kind: "node", id: node.id }]);
    expect(saved).toHaveBeenCalledTimes(3);
  });
});

describe("Remove Face model commit", () => {
  it("notifies after each atomic cut and can rebuild the empty mesh", () => {
    const changed = vi.fn();
    const state = new ShipCadModelState(changed);
    while (state.model.faces.length) {
      const before = state.model.faces.length;
      state.removeFace(state.model.faces[0].id);
      expect(state.model.faces.length).toBeLessThan(before);
    }
    expect(state.model.nodes).toEqual([]);
    expect(changed.mock.calls.length).toBeGreaterThan(0);
    const calls = changed.mock.calls.length;
    const result = state.addFace(
      "body",
      [
        { kind: "position", x: 0, y: -8 },
        { kind: "position", x: -8, y: 4 },
        { kind: "position", x: 8, y: 4 },
      ],
      "rebuild",
    );
    expect(result.ok).toBe(true);
    expect(state.model.nodes).toHaveLength(3);
    expect(state.model.faces).toHaveLength(1);
    expect(changed).toHaveBeenCalledTimes(calls + 1);
  });
});

describe("Add Face model commit", () => {
  it("commits detached faces and notifies consumers, but not on refusal", () => {
    const changed = vi.fn();
    const state = new ShipCadModelState(changed);
    const before = state.model;
    const mesh = before.parts.find((part) => part.kind === "mesh");
    if (!mesh) throw new Error("Seed has no mesh");
    const point = (x: number, y: number) => ({
      kind: "position" as const,
      x,
      y,
    });
    const refused = state.addFace(
      mesh.id,
      [point(20, 20), point(21, 20), point(22, 20)],
      "refused",
    );
    expect(refused.ok).toBe(false);
    expect(state.model).toBe(before);
    expect(changed).not.toHaveBeenCalled();
    const made = state.addFace(
      mesh.id,
      [point(20, 20), point(21, 20), point(20, 21)],
      "made",
    );
    expect(made.ok).toBe(true);
    expect(state.model.faces.length).toBe(before.faces.length + 2);
    expect(changed).toHaveBeenCalledOnce();
  });
});
