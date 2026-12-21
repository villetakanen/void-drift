import { describe, expect, it, vi } from "vitest";
import { seedModel } from "../lib/body";
import { captureMeshBaseline } from "../lib/mesh-transform";
import { resolveFaces } from "../lib/model";
import { createSelectionState } from "../lib/selection";
import { hitTestElement } from "../lib/selection-model";
import { listSplitEdges } from "../lib/split-edge";
import { toSvgMaster } from "../lib/svg-master";
import { TINY_PNG } from "../lib/test-png";
import { SHOULDER_HANDLE_NODE, ShipCadModelState } from "./model-state.svelte";
import { ShipCadSelection } from "./selection-state.svelte";
import { stageGeometry } from "./stage-geometry";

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
    state.setColormap(["body", empty, cockpit, "missing"], "chrome");
    expect(
      state.model.parts
        .filter((part) => part.kind === "mesh")
        .map((part) => part.colormap),
    ).toEqual(["chrome", "chrome"]);
    expect(state.model.nodes).toBe(before.nodes);
    expect(state.model.faces).toBe(before.faces);
    expect(state.model.parts.find((part) => part.id === cockpit)).toBe(
      before.parts.find((part) => part.id === cockpit),
    );
    state.setColormap(["body", empty], "chrome");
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
    state.movePlacedLayer(id, -2.1, 50);
    expect(state.model.parts.find((part) => part.id === id)).toMatchObject({
      cockpit: "lhi",
      name: "LHI cockpit",
      x: -2,
      y: 50,
    });
    state.deleteLayer(id);
    expect(state.model.parts.some((part) => part.id === id)).toBe(false);
    state.deleteLayer(id);
    expect(changed).toHaveBeenCalledTimes(5);
    expect(saved).toHaveBeenCalledTimes(5);
  });
});

it("deletes one mesh with its geometry and artwork before saving", () => {
  function detailedMesh(id: string) {
    const state = new ShipCadModelState(() => {}, [], seedModel(14, id));
    expect(state.splitEdge(listSplitEdges(state.model)[0], 0.5).ok).toBe(true);
    state.addMeshStamp(id, {
      name: "Insignia",
      dataUrl: TINY_PNG,
      x: 0,
      y: 0,
      width: 4,
      height: 4,
      rotation: 0,
    });
    return state;
  }
  const kept = detailedMesh("fin");
  const removed = detailedMesh("hull").model;
  const cockpit = kept.addCockpit([]);
  kept.movePlacedLayer(cockpit, 40, 40);
  const before = kept.model;
  const model = {
    ...before,
    parts: [before.parts[0], ...removed.parts, before.parts[1]],
    nodes: [...before.nodes, ...removed.nodes],
    faces: [...before.faces, ...removed.faces],
    panels: [...before.panels, ...removed.panels],
  };
  const saved = vi.fn(() => {
    expect(selection.current).toEqual([]);
    expect(selection.hover).toBeNull();
    expect(selection.of("node")).toEqual([]);
    expect(selection.of("surface")).toEqual([]);
  });
  const state = new ShipCadModelState(
    () => selection.revalidate(),
    [],
    model,
    saved,
  );
  const selection: ShipCadSelection = new ShipCadSelection(
    () => state.model,
    createSelectionState("node"),
  );
  selection.replace([{ kind: "node", id: removed.nodes[0].id }]);
  selection.setMode("surface");
  selection.replace([{ kind: "surface", id: removed.faces[0].id }]);
  selection.setMode("mesh");
  selection.replace([{ kind: "mesh", id: "hull" }]);
  selection.setHover({ kind: "mesh", id: "hull" });
  const point = { x: 0, y: 0 };
  expect(hitTestElement(model, point, "mesh", 0)?.id).toBe("hull");
  state.deleteLayer("hull");
  expect(saved).toHaveBeenCalledOnce();
  expect(state.model).toEqual(before);
  expect(hitTestElement(state.model, point, "mesh", 0)?.id).toBe("fin");
  expect(
    stageGeometry(state.model, resolveFaces(state.model)).map(
      (item) => item.id,
    ),
  ).toEqual(["fin", cockpit]);
  expect(toSvgMaster(state.model)).toBe(toSvgMaster(before));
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

it("commits independent circle edits and shares color with mesh layers", () => {
  const saved = vi.fn();
  const state = new ShipCadModelState(
    () => {},
    [],
    { ...seedModel(), version: "2.0.0" },
    saved,
  );
  const a = state.addCircle([]);
  const b = state.addCircle(["body"]);
  const both = [a, b];
  expect(state.model.parts.slice(1)).toMatchObject([
    {
      id: b,
      name: "Circle 2",
      x: 0,
      y: 0,
      radius: 4,
      colormap: "weapon",
      appearance: "raised",
    },
    { id: a, name: "Circle 1" },
  ]);
  state.movePlacedLayer(a, 2.01, -100);
  state.setCircleAxis([a], "radius", 0);
  state.setCircleAppearance([a], "recessed");
  state.setCircleAxis(both, "x", -4.23);
  expect(state.model.parts.slice(1)).toMatchObject([
    { x: -4.25, y: 0, radius: 4, appearance: "raised" },
    { x: -4.25, y: -64, radius: 0.25, appearance: "recessed" },
  ]);
  state.setCircleAxis(both, "y", 3);
  state.setCircleAxis(both, "radius", 100);
  state.setCircleAppearance(both, "recessed");
  state.setColormap(["body", ...both], "chrome");
  expect(state.model.parts[0]).toMatchObject({ colormap: "chrome" });
  for (const part of state.model.parts.slice(1)) {
    expect(part).toMatchObject({
      x: -4.25,
      y: 3,
      radius: 64,
      appearance: "recessed",
      colormap: "chrome",
    });
  }
  saved.mockClear();
  state.setCircleAxis(both, "radius", 64);
  state.setCircleAppearance(both, "recessed");
  expect(saved).not.toHaveBeenCalled();
  state.deleteLayer(a);
  state.deleteLayer(b);
  expect(state.model.version).toBe("2.0.0");
});

describe("edit history", () => {
  it("groups gestures, cancels interruption and preserves redo on no-op", () => {
    const saved = vi.fn();
    const state = new ShipCadModelState(() => {}, [], null, saved);
    const initial = state.model;
    state.setLight({ direction: initial.light.direction + 1 });
    const edited = state.model;
    state.undo();
    expect(state.model).toEqual(initial);
    state.beginGesture();
    state.setLight({ direction: initial.light.direction + 2 });
    state.undo();
    expect(state.model).toEqual(initial);
    expect(state.redoLabel).toBe("adjust lighting");
    state.beginGesture();
    state.setLight({ direction: initial.light.direction + 2 });
    state.setLight({ direction: initial.light.direction });
    state.finishGesture();
    expect(state.redoLabel).toBe("adjust lighting");
    state.redo();
    expect(state.model).toEqual(edited);
    saved.mockClear();
    state.beginGesture();
    state.setLight({ direction: initial.light.direction + 3 });
    expect(saved).not.toHaveBeenCalled();
    state.finishGesture();
    expect(saved).toHaveBeenCalledOnce();
    state.undo();
    expect(state.model).toEqual(edited);
  });

  it("preserves both history sequences through rejected and unchanged edits, then branches", () => {
    const state = new ShipCadModelState(() => {});
    const initial = state.model;
    state.renamePart("body", "Renamed");
    const renamed = state.model;
    state.setNodeAxis([SHOULDER_HANDLE_NODE], "x", state.shoulderWidth + 1);
    const moved = state.model;
    expect(moved).not.toEqual(renamed);
    state.setColormap(["body"], "chrome");
    const coloured = state.model;
    state.setLight({ direction: state.model.light.direction + 1 });
    const lit = state.model;
    state.undo();
    state.undo();
    const point = (x: number) => ({ kind: "position" as const, x, y: 20 });
    expect(
      state.addFace("body", [point(20), point(21), point(22)], "bad").ok,
    ).toBe(false);
    state.beginGesture();
    state.renamePart("body", "Temporary");
    state.cancelGesture();
    state.beginGesture();
    state.renamePart("body", "Temporary");
    state.renamePart("body", "Renamed");
    state.finishGesture();
    state.renamePart("body", "Renamed");
    for (const model of [renamed, initial]) {
      state.undo();
      expect(state.model).toEqual(model);
    }
    for (const model of [renamed, moved, coloured, lit]) {
      state.redo();
      expect(state.model).toEqual(model);
    }
    state.undo();
    state.undo();
    state.renamePart("body", "Branch");
    expect(state.redoLabel).toBeNull();
    state.undo();
    expect(state.model).toEqual(moved);
    state.undo();
    expect(state.model).toEqual(renamed);
  });

  it("does not commit implicit legacy light defaults", () => {
    const saved = vi.fn();
    const seed = seedModel();
    const legacy = {
      ...seed,
      version: "2.0.0" as const,
      light: {
        direction: seed.light.direction,
        elevation: seed.light.elevation,
      },
    };
    const state = new ShipCadModelState(() => {}, [], legacy, saved);
    state.setLight({ contrast: 100 });
    state.setLight({ response: "classic" });
    expect(state.model).toEqual(legacy);
    expect(state.undoLabel).toBeNull();
    expect(saved).not.toHaveBeenCalled();
  });

  it("records facet response and contrast independently in history", () => {
    const saved = vi.fn();
    const state = new ShipCadModelState(() => {}, [], null, saved);
    const initial = state.model.light;
    const response = initial.response === "balanced" ? "classic" : "balanced";
    state.setLight({ response });
    state.setLight({ contrast: 200 });
    expect(state.model.light).toEqual({ ...initial, response, contrast: 200 });
    expect(saved).toHaveBeenCalled();
    state.undo();
    expect(state.model.light.contrast).toBe(initial.contrast);
    state.undo();
    expect(state.model.light).toEqual(initial);
    state.redo();
    state.redo();
    expect(state.model.light.contrast).toBe(200);
  });

  it("retains the latest 100 actions and discards redo on a branch", () => {
    const state = new ShipCadModelState(() => {});
    const direction = state.model.light.direction;
    for (let i = 1; i <= 101; i++) state.setLight({ direction: direction + i });
    for (let i = 0; i < 100; i++) state.undo();
    expect(state.model.light.direction).toBe(direction + 1);
    expect(state.undoLabel).toBeNull();
    state.redo();
    state.setLight({ direction: direction + 200 });
    expect(state.redoLabel).toBeNull();
  });
});
