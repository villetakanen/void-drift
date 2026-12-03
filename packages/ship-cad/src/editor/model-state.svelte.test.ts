import { describe, expect, it, vi } from "vitest";
import { captureMeshBaseline } from "../lib/mesh-transform";
import { createSelectionState } from "../lib/selection";
import { listSplitEdges } from "../lib/split-edge";
import { ShipCadModelState } from "./model-state.svelte";
import { ShipCadSelection } from "./selection-state.svelte";

describe("Colormap commits", () => {
  it("changes selected meshes including empty ones, skips cockpits and no-ops", () => {
    const changed = vi.fn();
    const saved = vi.fn();
    const state = new ShipCadModelState(changed, [], null, saved);
    const empty = state.addMesh([]);
    const cockpit = state.addCockpit([]);
    const before = state.model;
    changed.mockClear();
    saved.mockClear();
    state.setColormap(["body", empty, cockpit, "missing"], "equipment");
    expect(
      state.model.parts
        .filter((part) => part.kind === "mesh")
        .map((part) => part.colormap),
    ).toEqual(["equipment", "equipment"]);
    expect(state.model.nodes).toBe(before.nodes);
    expect(state.model.faces).toBe(before.faces);
    expect(state.model.parts.find((part) => part.id === cockpit)).toBe(
      before.parts.find((part) => part.id === cockpit),
    );
    state.setColormap(["body", empty], "equipment");
    expect(changed).toHaveBeenCalledOnce();
    expect(saved).toHaveBeenCalledOnce();
  });
});

describe("Mesh transform commits", () => {
  it("uses drag snapshots, revalidates and saves each change", () => {
    const changed = vi.fn();
    const saved = vi.fn();
    const state = new ShipCadModelState(changed, [], null, saved);
    const base = state.model;
    const baseline = captureMeshBaseline(base, ["body"]);
    state.scaleMeshesFrom(baseline, ["body"], 1.5);
    state.scaleMeshesFrom(baseline, ["body"], 1.25);
    expect(state.model.nodes[0].y).toBe(base.nodes[0].y * 1.25);
    state.scaleMeshesXY(["body"], 1.05);
    const movedBase = state.model;
    const movedBaseline = captureMeshBaseline(movedBase, ["body"]);
    state.moveMeshesYFrom(movedBaseline, ["body"], 2);
    state.moveMeshesYFrom(movedBaseline, ["body"], -1);
    expect(state.model.nodes[0].y).toBe(movedBase.nodes[0].y - 1);
    state.moveMeshesY(["body"], 0.25);
    expect(state.model.nodes[0].y).toBe(movedBase.nodes[0].y - 0.75);
    expect(changed).toHaveBeenCalledTimes(6);
    expect(saved).toHaveBeenCalledTimes(6);
  });
});

it("preserves intervening layer edits during a transform", () => {
  const state = new ShipCadModelState(() => {});
  const cockpit = state.addCockpit([]);
  const baseline = captureMeshBaseline(state.model, ["body"]);
  state.scaleMeshesFrom(baseline, ["body"], 1.1);
  state.renamePart("body", "Renamed");
  state.moveMeshes(["body"], "raise");
  state.scaleMeshesFrom(baseline, ["body"], 1.2);
  expect(state.model.parts.map((part) => part.id)).toEqual([cockpit, "body"]);
  expect(state.model.parts.find((part) => part.id === "body")?.name).toBe(
    "Renamed",
  );
});

describe("Cockpit model commits", () => {
  it("commits edits and skips no-ops", () => {
    const changed = vi.fn();
    const saved = vi.fn();
    const state = new ShipCadModelState(changed, [], null, saved);
    const id = state.addCockpit(["body"]);
    expect(id).toMatch(/^cockpit-/);
    state.setCockpitType([id], "lhi");
    state.setCockpitAxis([id], "x", 1.1);
    state.moveCockpit(id, -2.1, 50);
    expect(state.model.parts.find((part) => part.id === id)).toMatchObject({
      cockpit: "lhi",
      name: "LHI cockpit",
      x: -2,
      y: 50,
    });
    state.removeCockpits([id]);
    expect(state.model.parts.some((part) => part.id === id)).toBe(false);
    state.removeCockpits([id]);
    expect(changed).toHaveBeenCalledTimes(5);
    expect(saved).toHaveBeenCalledTimes(5);
  });
});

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
