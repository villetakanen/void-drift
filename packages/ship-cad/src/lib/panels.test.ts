import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import { isPanelFlat, twinPanel } from "./model";
import { type Model, modelSchema } from "./model-schema";
import { modelProblem } from "./model-validity";
import { setNodeAxis } from "./node-position";
import { canUnlink, link, linkState, unlink } from "./panels";

const id = (local: string) => `body/${local}`;
const face = (a: string, b: string) => id(`face:${a}:${b}`);
const seed = seedModel();
const z = (model: Model, local: string) => {
  const node = model.nodes.find((n) => n.id === id(local));
  if (!node) throw new Error(`No node ${local}`);
  return node.z;
};
const withHeights = (model: Model, heights: Record<string, number>): Model => ({
  ...model,
  nodes: model.nodes.map((node) => {
    const local = node.id.slice("body/".length);
    return local in heights ? { ...node, z: heights[local] } : node;
  }),
});
const NOSE = face("nose", "port-shoulder");
const TIP = face("port-shoulder", "port-wing-tip");
const ROOT = face("port-wing-tip", "port-wing-root");
const STARBOARD_TIP = face("starboard-wing-tip", "starboard-shoulder");
const STARBOARD_NOSE = face("starboard-shoulder", "nose");
// Every node but the listed ones keeps its object.
const onlyMoved = (before: Model, after: Model, moved: string[]) =>
  after.nodes.forEach((node, i) => {
    if (!moved.map(id).includes(node.id)) expect(node).toBe(before.nodes[i]);
  });

describe("Link", () => {
  it("uses the first surface on each side and keeps both adjustments on unlink", () => {
    const start = seedModel();
    for (const face of start.faces) {
      if (face.id === TIP) face.shadeAdjustment = -1;
      if (face.id === STARBOARD_TIP) face.shadeAdjustment = 2;
    }
    const { model } = link(start, [TIP, NOSE]);
    const shades = (m: Model) =>
      [NOSE, TIP, STARBOARD_TIP, STARBOARD_NOSE].map(
        (id) => m.faces.find((f) => f.id === id)?.shadeAdjustment,
      );
    expect(shades(model)).toEqual([-1, -1, 2, 2]);
    expect(shades(unlink(model, [TIP]))).toEqual([-1, -1, 2, 2]);
    expect(shades(link(start, [STARBOARD_TIP, TIP]).model)).toEqual([
      undefined,
      2,
      2,
      undefined,
    ]);
    expect(shades(link(start, [NOSE, TIP]).model)).toEqual(
      Array(4).fill(undefined),
    );
    expect(modelProblem({ ...start, panels: model.panels })).toContain(
      "inconsistent shade adjustments",
    );
  });

  it("links two faces that already share a plane", () => {
    const { model, selection } = link(seed, [NOSE, TIP]);
    expect(model.panels).toEqual([
      { faces: [NOSE, TIP] },
      { faces: [STARBOARD_TIP, STARBOARD_NOSE] },
    ]);
    expect(twinPanel(model, model.panels[0])).toBe(model.panels[1]);
    expect(model.nodes).toEqual(seed.nodes);
    expect(selection).toEqual([NOSE, TIP]);
    expect(modelProblem(model)).toBeNull();
  });

  it("moves the other faces onto the first-selected face's plane", () => {
    const start = withHeights(seed, { nose: 6 });
    const { model } = link(start, [NOSE, TIP]);
    for (const side of ["port", "starboard"]) {
      const tip = model.nodes.find((n) => n.id === id(`${side}-wing-tip`));
      expect(tip).toMatchObject({ x: side === "port" ? -7 : 7, y: 13 });
      expect(tip?.z).toBe(-3.25);
    }
    expect(z(model, "nose")).toBe(6);
    for (const local of ["spine", "port-shoulder", "starboard-shoulder"])
      expect(z(model, local)).toBe(0);
    onlyMoved(start, model, ["port-wing-tip", "starboard-wing-tip"]);
    expect(modelProblem(model)).toBeNull();

    const unlinked = unlink(model, [NOSE, TIP]);
    const levelled = setNodeAxis(unlinked, [id("port-wing-tip")], "z", 0);
    const again = link(levelled, [TIP, NOSE]).model;
    expect(z(again, "nose")).toBe(0);
    onlyMoved(levelled, again, ["nose"]);
    expect(modelProblem(again)).toBeNull();
  });

  it("merges panels by linking a face of one", () => {
    const start = withHeights(link(seed, [NOSE, TIP]).model, {
      nose: 6,
      "port-wing-tip": -3.25,
      "starboard-wing-tip": -3.25,
    });
    expect(modelProblem(start)).toBeNull();
    const { model, selection } = link(start, [NOSE, TIP, ROOT]);
    expect(model.panels).toEqual([
      { faces: [NOSE, TIP, ROOT] },
      {
        faces: [
          face("starboard-wing-root", "starboard-wing-tip"),
          STARBOARD_TIP,
          STARBOARD_NOSE,
        ],
      },
    ]);
    expect(selection).toEqual([NOSE, TIP, ROOT]);
    expect(z(model, "port-wing-root")).toBe(-3.25);
    expect(z(model, "starboard-wing-root")).toBe(-3.25);
    expect(modelProblem(model)).toBeNull();
  });

  it("selects twin faces only for a panel that is its own twin", () => {
    const { model, selection } = link(seed, [NOSE, STARBOARD_NOSE]);
    expect(model.panels).toEqual([{ faces: [NOSE, STARBOARD_NOSE] }]);
    expect(selection).toEqual([NOSE, STARBOARD_NOSE]);
    // A face and a panel holding its twin merge into one own-twin panel.
    const sides = link(seed, [NOSE, TIP]).model;
    const merged = link(sides, [NOSE, STARBOARD_TIP]);
    expect(merged.model.panels).toEqual([
      { faces: [NOSE, TIP, STARBOARD_TIP, STARBOARD_NOSE] },
    ]);
    expect(merged.selection).toEqual([
      NOSE,
      TIP,
      STARBOARD_TIP,
      STARBOARD_NOSE,
    ]);
  });

  it("reports when Link is available", () => {
    expect(linkState(seed, [])).toBe("unavailable");
    expect(linkState(seed, [NOSE])).toBe("unavailable");
    expect(linkState(seed, [NOSE, NOSE])).toBe("unavailable");
    expect(linkState(seed, [NOSE, TIP])).toBe("available");
    const linked = link(seed, [NOSE, TIP]).model;
    expect(linkState(linked, [NOSE, TIP])).toBe("unavailable");
    expect(linkState(linked, [NOSE, ROOT])).toBe("available");
    expect(link(linked, [NOSE, TIP]).model).toBe(linked);
    expect(() => linkState(seed, [NOSE, "missing"])).toThrow(RangeError);
  });
});

describe("Unlink", () => {
  it("unlinks a panel and its twin without moving a node", () => {
    const linked = link(seed, [NOSE, TIP]).model;
    expect(canUnlink(linked, [NOSE])).toBe(true);
    expect(canUnlink(linked, [ROOT])).toBe(false);
    const next = unlink(linked, [NOSE]);
    expect(next.panels).toEqual([]);
    expect(next.nodes).toBe(linked.nodes);
    expect(unlink(next, [NOSE])).toBe(next);
    const raised = setNodeAxis(next, [id("port-shoulder")], "z", 2);
    onlyMoved(next, raised, ["port-shoulder", "starboard-shoulder"]);
  });
});

describe("Persistence", () => {
  it("restores panels with every node at its saved height", () => {
    const model = setNodeAxis(
      link(seed, [NOSE, TIP]).model,
      [id("nose")],
      "z",
      6,
    );
    expect(z(model, "spine")).toBe(3.12);
    const restored = modelSchema.parse(JSON.parse(JSON.stringify(model)));
    expect(restored).toEqual(model);
    expect(modelProblem(restored)).toBeNull();
    expect(restored.panels.every((p) => isPanelFlat(restored, p))).toBe(true);
  });
});
