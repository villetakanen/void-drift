import { describe, expect, it } from "vitest";
import { PRIMARY_BODY_ID, seedModel } from "../lib/body";
import type { Model } from "../lib/model-schema";
import {
  addToSelection,
  clearHover,
  clearSelection,
  createSelectionState,
  removeFromSelection,
  replaceSelection,
  setHover,
  setMode,
  toggleSelection,
} from "../lib/selection";
import type { ElementKind, ElementRef } from "../lib/selection-schema";
import { type NodeDrag, ShipCadModelState } from "./model-state.svelte";
import { ShipCadSelection } from "./selection-state.svelte";

const ref = (kind: ElementKind, id: string): ElementRef => ({ kind, id });
const full = seedModel();
const faceA = ref("surface", full.faces[0].id);
const faceB = ref("surface", full.faces[1].id);
const faceC = ref("surface", full.faces[2].id);
const bodyRef = ref("mesh", PRIMARY_BODY_ID);

// The model is injected as a getter so a test can make elements disappear.
function setup(mode: ElementKind = "surface") {
  let model: Model = full;
  const selection = new ShipCadSelection(
    () => model,
    createSelectionState(mode),
  );
  const without = (id: string) => {
    model = { ...model, faces: model.faces.filter((f) => f.id !== id) };
    selection.revalidate();
  };
  const restore = () => {
    model = full;
    selection.revalidate();
  };
  return { selection, without, restore };
}

describe("ShipCadSelection operations", () => {
  it("delegates every operation to the library", () => {
    const { selection } = setup();
    let expected = createSelectionState("surface");
    const steps: [() => void, (s: typeof expected) => typeof expected][] = [
      [() => selection.replace([faceA]), (s) => replaceSelection(s, [faceA])],
      [
        () => selection.add([faceB, faceC]),
        (s) => addToSelection(s, [faceB, faceC]),
      ],
      [() => selection.remove([faceB]), (s) => removeFromSelection(s, [faceB])],
      [
        () => selection.toggle([faceA, faceB]),
        (s) => toggleSelection(s, [faceA, faceB]),
      ],
      [() => selection.setHover(faceC), (s) => setHover(s, faceC)],
      [() => selection.clearHover(), clearHover],
      [() => selection.clear(), clearSelection],
      [() => selection.setMode("node"), (s) => setMode(s, "node")],
    ];
    for (const [act, lib] of steps) {
      act();
      expected = lib(expected);
      expect(selection.state).toEqual(expected);
    }
  });

  it("reads the current selection, hover and mode from the one value", () => {
    const { selection } = setup();
    selection.replace([faceA, faceB]);
    selection.setHover(faceC);
    expect(selection.mode).toBe("surface");
    expect(selection.current).toEqual([faceA, faceB]);
    expect(selection.of("surface")).toEqual([faceA, faceB]);
    expect(selection.isSelected(faceB)).toBe(true);
    expect(selection.isSelected(faceC)).toBe(false);
    expect(selection.hover).toEqual(faceC);
    expect(selection.isHover(faceC)).toBe(true);
  });

  it("remembers each kind's selection across mode changes", () => {
    const { selection } = setup("node");
    const nose = ref("node", full.nodes[0].id);
    selection.replace([nose]);
    selection.setMode("surface");
    selection.replace([faceA]);
    selection.setMode("mesh");
    selection.replace([bodyRef]);
    selection.setMode("node");
    expect(selection.current).toEqual([nose]);
    expect(selection.isSelected(faceA)).toBe(false);
    selection.setMode("surface");
    expect(selection.current).toEqual([faceA]);
    expect(selection.of("mesh")).toEqual([bodyRef]);
  });

  it("clears remembered geometry while preserving mesh selection and hover", () => {
    const { selection } = setup("node");
    selection.replace([ref("node", full.nodes[0].id)]);
    selection.setMode("surface");
    selection.replace([faceA]);
    selection.setMode("mesh");
    selection.replace([bodyRef]);
    selection.setHover(bodyRef);
    selection.clearGeometry();
    expect(selection.mode).toBe("mesh");
    expect(selection.of("mesh")).toEqual([bodyRef]);
    expect(selection.of("node")).toEqual([]);
    expect(selection.of("surface")).toEqual([]);
    expect(selection.hover).toEqual(bodyRef);
    selection.setMode("surface");
    selection.setHover(faceA);
    selection.clearGeometry();
    expect(selection.hover).toBeNull();
    expect(selection.mode).toBe("surface");
    expect(selection.of("mesh")).toEqual([bodyRef]);
  });

  it("clears hover on a mode change, not on the same mode", () => {
    const { selection } = setup();
    selection.setHover(faceA);
    selection.setMode("surface");
    expect(selection.hover).toEqual(faceA);
    selection.setMode("node");
    expect(selection.hover).toBeNull();
  });

  it("ignores a wrong-kind argument whole", () => {
    const { selection } = setup();
    selection.replace([faceA]);
    selection.add([faceB, ref("node", full.nodes[0].id)]);
    expect(selection.current).toEqual([faceA]);
  });
});

describe("ShipCadSelection validity", () => {
  it("drops a selected face and hover when the model loses it", () => {
    const { selection, without } = setup();
    selection.replace([faceA, faceB]);
    selection.setHover(faceB);
    without(faceB.id);
    expect(selection.current).toEqual([faceA]);
    expect(selection.hover).toBeNull();
  });

  it("does not reselect a removed element that comes back with its id", () => {
    const { selection, without, restore } = setup();
    selection.replace([faceA, faceB]);
    without(faceB.id);
    restore();
    expect(selection.current).toEqual([faceA]);
    expect(selection.isSelected(faceB)).toBe(false);
  });

  it("commits the drop for kinds that are not the active one", () => {
    const { selection, without, restore } = setup();
    selection.replace([faceA]);
    selection.setMode("node");
    without(faceA.id);
    restore();
    selection.setMode("surface");
    expect(selection.current).toEqual([]);
  });

  it("keeps the selection when the model only changes shape", () => {
    const { selection } = setup();
    selection.replace([faceA]);
    selection.revalidate();
    expect(selection.current).toEqual([faceA]);
  });

  it("commits nothing dangling when an operation names an unresolved reference", () => {
    const { selection, without } = setup();
    const gone = ref("surface", "body/face:missing");
    selection.replace([faceA, gone]);
    expect(selection.current).toEqual([faceA]);
    selection.add([gone]);
    selection.toggle([gone]);
    expect(selection.current).toEqual([faceA]);
    selection.setHover(gone);
    expect(selection.hover).toBeNull();
    without(faceA.id);
    selection.replace([faceA]);
    expect(selection.current).toEqual([]);
  });

  it("starts valid against the actual initial model", () => {
    const state = replaceSelection(createSelectionState("surface"), [
      faceA,
      ref("surface", "body/face:missing"),
    ]);
    const selection = new ShipCadSelection(() => full, state);
    expect(selection.current).toEqual([faceA]);
  });
});

describe("ShipCadModelState", () => {
  it("applies the closest valid value, commits and exposes the model", () => {
    const calls: number[] = [];
    const state = new ShipCadModelState(() =>
      calls.push(state.model.nodes.length),
    );
    state.setShoulderWidth(999);
    state.setNodeAxis(["body/spine"], "z", 3.2);
    expect(state.shoulderWidth).toBe(64);
    const seed = seedModel(64);
    expect(state.model).toEqual({
      ...seed,
      nodes: seed.nodes.map((node) =>
        node.id === "body/spine" ? { ...node, z: 3.25 } : node,
      ),
    });
    expect(calls).toHaveLength(2);
  });

  it("sets each node's axis with its mirror twin and keeps the rest", () => {
    const state = new ShipCadModelState(() => {});
    state.setNodeAxis(["body/nose"], "z", 4);
    state.setNodeAxis(["body/port-shoulder"], "z", 1);
    const node = (id: string) =>
      state.model.nodes.find((n) => n.id === `body/${id}`);
    expect(node("nose")?.z).toBe(4);
    expect(node("starboard-shoulder")?.z).toBe(1);
    state.setNodeAxis(["body/nose", "body/port-shoulder"], "z", 2.5);
    expect(
      ["nose", "port-shoulder", "starboard-shoulder"].map((id) => node(id)?.z),
    ).toEqual([2.5, 2.5, 2.5]);
    state.setNodeAxis(["body/port-wing-tip"], "y", 15);
    expect(node("port-wing-tip")).toMatchObject({ x: -7, y: 15 });
    expect(node("starboard-wing-tip")).toMatchObject({ x: 7, y: 15 });
    expect(node("spine")).toMatchObject({ x: 0, y: 0, z: 0 });
  });

  it("rejects non-finite input without committing", () => {
    const calls: number[] = [];
    const state = new ShipCadModelState(() => calls.push(1));
    expect(() => state.setShoulderWidth(Number.NaN)).toThrow(RangeError);
    expect(() => state.setNodeAxis(["body/nose"], "z", Number.NaN)).toThrow(
      RangeError,
    );
    expect(state.shoulderWidth).toBe(14);
    expect(state.model).toEqual(seedModel());
    expect(calls).toEqual([]);
  });

  it("calls onChange after the new model is readable, in the same mutation", () => {
    const widths: number[] = [];
    const state = new ShipCadModelState(() =>
      widths.push(state.model.nodes[1].x),
    );
    state.setShoulderWidth(20);
    state.setShoulderWidth(6);
    expect(widths).toEqual([-20, -6]);
  });

  it("places cockpits after the mesh and refuses a repeated identity", () => {
    const cockpit = {
      kind: "cockpit" as const,
      id: "cockpit",
      name: "Cockpit",
      cockpit: "aegis" as const,
      x: 0,
      y: 18,
    };
    const state = new ShipCadModelState(() => {}, [cockpit]);
    expect(state.model.parts).toEqual([
      { kind: "mesh", id: PRIMARY_BODY_ID, name: "Hull", colormap: "ship" },
      cockpit,
    ]);
    expect(
      () => new ShipCadModelState(() => {}, [{ ...cockpit, id: "body/nose" }]),
    ).toThrow(/Duplicate identity/);
  });

  it("keeps the selection when faces are linked and unlinked", () => {
    const modelState = new ShipCadModelState(() => selection.revalidate());
    const selection = new ShipCadSelection(
      () => modelState.model,
      createSelectionState("surface"),
    );
    selection.replace([faceA, faceB]);
    selection.setHover(faceC);
    const ids = selection.of("surface").map((face) => face.id);
    selection.replace(modelState.link(ids).map((id) => ref("surface", id)));
    expect(modelState.model.panels).toHaveLength(2);
    expect(selection.current).toEqual([faceA, faceB]);
    expect(selection.hover).toEqual(faceC);
    modelState.unlink(ids);
    expect(modelState.model.panels).toEqual([]);
    expect(selection.current).toEqual([faceA, faceB]);
  });

  it("holds a drag's first choice of nodes until the drag ends", () => {
    const modelState = new ShipCadModelState(() => {});
    modelState.link([full.faces[0].id, full.faces[1].id]);
    const ids = ["body/nose", "body/spine"];
    const drag: NodeDrag = {};
    // A step to the current value asks for no change and holds nothing.
    modelState.setNodeAxis(ids, "z", 0, drag);
    expect(drag.choice).toBeUndefined();
    modelState.setNodeAxis(ids, "z", 2, drag);
    expect(drag.choice).toEqual(["body/port-wing-tip"]);
    const held = drag.choice;
    modelState.setNodeAxis(ids, "z", 4, drag);
    expect(drag.choice).toBe(held);
    const tip = modelState.model.nodes.find(
      (n) => n.id === "body/port-wing-tip",
    );
    expect(tip?.z).toBe(2);
  });

  it("keeps a selected face selected while the shape changes", () => {
    const modelState = new ShipCadModelState(() => selection.revalidate());
    const selection = new ShipCadSelection(
      () => modelState.model,
      createSelectionState("surface"),
    );
    const face = ref("surface", modelState.model.faces[3].id);
    selection.replace([face]);
    modelState.setShoulderWidth(20);
    modelState.setNodeAxis(["body/spine"], "z", 4);
    expect(selection.current).toEqual([face]);
  });
});
