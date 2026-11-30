import { describe, expect, it, vi } from "vitest";
import { ShipCadModelState } from "./model-state.svelte";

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
