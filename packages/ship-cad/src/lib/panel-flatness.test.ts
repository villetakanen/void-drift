import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import { isPanelFlat, panelPlane } from "./model";
import { DEFAULT_LIGHT, type Model } from "./model-schema";
import { modelProblem } from "./model-validity";
import { setNodeAxis } from "./node-position";
import { adjustHeights, chooseAdjustment, exactHeight } from "./panel-flatness";
import { link, linkRefusal, linkState } from "./panels";
import { splitEdge } from "./split-edge";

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
const panel = (...faces: string[]) => ({ faces });
// The nose-to-shoulder and shoulder-to-wing-tip faces linked on each side.
const FRONT = [
  panel(face("nose", "port-shoulder"), face("port-shoulder", "port-wing-tip")),
  panel(
    face("starboard-wing-tip", "starboard-shoulder"),
    face("starboard-shoulder", "nose"),
  ),
];
// The wing-root-to-transom and transom-to-transom-centre faces on each side.
const TAIL = [
  panel(
    face("port-wing-root", "port-transom"),
    face("port-transom", "transom-centre"),
  ),
  panel(
    face("transom-centre", "starboard-transom"),
    face("starboard-transom", "starboard-wing-root"),
  ),
];
const allFlat = (model: Model) =>
  model.panels.every((p) => isPanelFlat(model, p));
const valid = (model: Model) => {
  expect(modelProblem(model)).toBeNull();
  expect(allFlat(model)).toBe(true);
};

describe("Panel flatness", () => {
  it("keeps a split panel flat when an anchor is raised", () => {
    const split = splitEdge(
      seed,
      [id("nose"), id("port-shoulder")],
      0.5,
      "flat",
    );
    expect(split.ok).toBe(true);
    if (!split.ok) return;
    const next = setNodeAxis(split.model, [id("nose")], "z", 4);
    const locked = next.nodes.find((n) => n.id === id("flat/1"));
    expect(locked?.z).toBe(2);
    expect(z(next, "nose")).toBe(4);
    valid(next);
  });
  it("levels a panel that is linked with its own twin", () => {
    const model = withHeights(seed, { spine: 3 });
    const { model: next } = link(model, [
      face("port-shoulder", "port-wing-tip"),
      face("starboard-wing-tip", "starboard-shoulder"),
    ]);
    expect(next.panels).toEqual([
      panel(
        face("port-shoulder", "port-wing-tip"),
        face("starboard-wing-tip", "starboard-shoulder"),
      ),
    ]);
    expect(z(next, "spine")).toBe(3);
    expect(z(next, "port-shoulder")).toBe(3);
    expect(z(next, "starboard-shoulder")).toBe(3);
    expect(z(next, "port-wing-tip")).toBe(1.5);
    expect(z(next, "starboard-wing-tip")).toBe(1.5);
    expect(panelPlane(next, next.panels[0])?.a).toBe(0);
    valid(next);
  });

  it("refuses a link that would leave the height range", () => {
    const model = withHeights(seed, { nose: 12, spine: -6 });
    const faces = [
      face("nose", "port-shoulder"),
      face("port-shoulder", "port-wing-tip"),
    ];
    // The nose face's plane puts the wing tips at z = -12.75.
    const plane = panelPlane(model, panel(faces[0], faces[0]));
    expect(
      exactHeight(
        (plane?.a ?? 0) * -7 + (plane?.b ?? 0) * 13 + (plane?.c ?? 0),
      ),
    ).toBe(-12.75);
    expect(linkState(model, faces)).toBe("refused");
    expect(linkRefusal(model, faces)).toBe(true);
    expect(link(model, faces).model).toBe(model);
  });

  it("raises a node of a panel", () => {
    const model = { ...seed, panels: FRONT };
    const next = setNodeAxis(model, [id("nose")], "z", 6);
    expect(z(next, "nose")).toBe(6);
    expect(z(next, "spine")).toBe(3.12);
    for (const local of ["shoulder", "wing-tip"]) {
      expect(z(next, `port-${local}`)).toBe(0);
      expect(z(next, `starboard-${local}`)).toBe(0);
    }
    valid(next);
  });

  it("adjusts a second panel through a shared node", () => {
    const model = { ...seed, panels: [...FRONT, ...TAIL] };
    const next = setNodeAxis(model, [id("nose")], "z", 6);
    expect(z(next, "spine")).toBe(3.12);
    expect(z(next, "transom-centre")).toBe(3.12);
    for (const local of ["shoulder", "wing-tip", "wing-root", "transom"]) {
      expect(z(next, `port-${local}`)).toBe(0);
      expect(z(next, `starboard-${local}`)).toBe(0);
    }
    expect(next.panels).toHaveLength(4);
    valid(next);
  });

  it("stops a height edit where a panel node reaches the limit", () => {
    const model = { ...seed, panels: FRONT };
    // End asks for the largest height.
    const next = setNodeAxis(model, [id("spine")], "z", 12);
    expect(z(next, "spine")).toBe(6);
    expect(z(next, "nose")).toBeGreaterThan(11.5);
    expect(z(next, "nose")).toBeLessThan(12);
    valid(next);
    // The same nodes move throughout: another End leaves it there.
    expect(setNodeAxis(next, [id("spine")], "z", 12)).toEqual(next);
  });

  it("moves a panel node in plan", () => {
    const model = withHeights(
      { ...seed, panels: FRONT },
      { nose: 6, "port-wing-tip": -3.25, "starboard-wing-tip": -3.25 },
    );
    valid(model);
    const next = setNodeAxis(model, [id("port-wing-tip")], "y", 15);
    for (const side of ["port", "starboard"]) {
      const tip = next.nodes.find((n) => n.id === id(`${side}-wing-tip`));
      expect(tip?.y).toBe(15);
      expect(tip?.z).toBe(-3.75);
    }
    next.nodes.forEach((node, i) => {
      if (!node.id.endsWith("wing-tip")) expect(node).toBe(model.nodes[i]);
    });
    valid(next);
  });

  it("tilts a panel that spans the centreline", () => {
    const model = {
      ...seed,
      panels: [
        panel(
          face("nose", "port-shoulder"),
          face("starboard-shoulder", "nose"),
        ),
      ],
    };
    const next = setNodeAxis(model, [id("port-shoulder")], "z", 2);
    expect(z(next, "port-shoulder")).toBe(2);
    expect(z(next, "starboard-shoulder")).toBe(2);
    expect(z(next, "spine")).toBe(2);
    expect(z(next, "nose")).toBe(0);
    expect(panelPlane(next, next.panels[0])?.a).toBe(0);
    valid(next);
  });

  it("keeps a shoulder drag on the panels' planes", () => {
    const model = withHeights(
      { ...seed, panels: FRONT },
      { nose: 6, "port-wing-tip": -3.25, "starboard-wing-tip": -3.25 },
    );
    const next = setNodeAxis(model, [id("starboard-shoulder")], "x", 10);
    const shoulder = next.nodes.find((n) => n.id === id("port-shoulder"));
    expect(shoulder).toMatchObject({ x: -10, y: 0, z: 0 });
    next.nodes.forEach((node, i) => {
      if (!node.id.endsWith("shoulder")) expect(node).toBe(model.nodes[i]);
    });
    valid(next);
  });
});

describe("Panel order", () => {
  it("gives the same heights whatever order a panel lists its faces in", () => {
    const reversed = FRONT.map((p) => panel(...[...p.faces].reverse()));
    const model = withHeights({ ...seed, panels: FRONT }, { nose: 1e-7 });
    const other = { ...model, panels: reversed };
    const ids = [id("port-shoulder")];
    expect(setNodeAxis(other, ids, "z", 2).nodes).toEqual(
      setNodeAxis(model, ids, "z", 2).nodes,
    );
    expect(setNodeAxis(other, ids, "x", 10).nodes).toEqual(
      setNodeAxis(model, ids, "x", 10).nodes,
    );
  });
});

describe("Held choice", () => {
  it("moves the same nodes at every value of a drag", () => {
    // Pinning the nose and spine would move the wing tips; a drag that holds
    // the shoulders keeps moving them instead.
    const model = { ...seed, panels: FRONT };
    const ids = [id("nose"), id("spine")];
    const held = [id("port-shoulder")];
    expect(
      chooseAdjustment(model, { pinned: new Map([[ids[0], 2]]) }),
    ).not.toEqual(held);
    let next = model;
    for (const [value, shoulder] of [
      [2, -2],
      [3, -3],
      [4, -4],
    ]) {
      next = setNodeAxis(next, ids, "z", value, held);
      expect(z(next, "nose")).toBe(value);
      expect(z(next, "spine")).toBe(value);
      expect(z(next, "port-shoulder")).toBe(shoulder);
      expect(z(next, "starboard-shoulder")).toBe(shoulder);
      expect(z(next, "port-wing-tip")).toBe(0);
      valid(next);
    }
    // Without a held choice each edit chooses for itself: the wing tips.
    const free = setNodeAxis(model, ids, "z", 4);
    expect(z(free, "port-shoulder")).toBe(0);
    expect(z(free, "port-wing-tip")).toBe(2);
  });
});

describe("Constraints order", () => {
  it("prefers the smallest largest change among equally few nodes", () => {
    // Pinning the nose and spine leaves the shoulders (to -6) or the wing
    // tips (to 3) to move.
    const model = { ...seed, panels: FRONT };
    const pinned = new Map([
      [id("nose"), 6],
      [id("spine"), 6],
    ]);
    expect(chooseAdjustment(model, { pinned })).toEqual([id("port-wing-tip")]);
    const next = setNodeAxis(model, [id("nose"), id("spine")], "z", 6);
    expect(z(next, "port-wing-tip")).toBe(3);
    expect(z(next, "starboard-wing-tip")).toBe(3);
    expect(z(next, "port-shoulder")).toBe(0);
  });

  it("keeps the earliest node in model order where results tie", () => {
    // A square panel of two faces; raising a moves one of b, c or d by 1.
    const node = (name: string, x: number, y: number) => ({
      id: name,
      mesh: "m",
      x,
      y,
      z: 0,
      mirror: null,
    });
    const square: Model = {
      light: DEFAULT_LIGHT,
      parts: [{ kind: "mesh", id: "m", name: "Mesh", colormap: "ship" }],
      nodes: [
        node("a", 0, 0),
        node("b", 10, 0),
        node("c", 10, 10),
        node("d", 0, 10),
      ],
      faces: [
        { id: "abc", mesh: "m", nodes: ["a", "b", "c"] },
        { id: "acd", mesh: "m", nodes: ["a", "c", "d"] },
      ],
      panels: [panel("abc", "acd")],
    };
    const pinned = new Map([["a", 1]]);
    expect(chooseAdjustment(square, { pinned })).toEqual(["d"]);
    const next = adjustHeights(square, { pinned });
    expect(next?.nodes.map((n) => n.z)).toEqual([1, 0, 0, 1]);
  });
});
