import { expect, it } from "vitest";
import { seedModel } from "./body";
import {
  boundaryGuides,
  cubicReachLimits,
  curveControl,
  curveProblem,
  mirror,
  outlineSides,
  outlinesOverlap,
  simpleOutline,
} from "./curve-outline";
import { validateModel } from "./model-validity";
import { splitEdge } from "./split-edge";

const node = (id: string, x: number, y: number) => ({
  id,
  x,
  y,
  z: 0,
  mirror: null,
  mesh: "body",
});
const curve = {
  smooth: "s",
  corner: "e",
  guide: "g",
  reach: 1,
  second: { guide: "h", reach: 1 },
};
it("caps both reaches at a forward crossing only when both handles are shorter than the chord", () => {
  const ends = [node("s", 0, 0), node("e", 6, 8)];
  const limits = (x: number, y: number) =>
    cubicReachLimits(curve, [...ends, node("g", -2, 0), node("h", x, y)]);
  expect(limits(6, 10)).toEqual([3, 4]);
  expect(limits(6, 6)).toEqual([5, 5]);
  expect(limits(8, 8)).toEqual([5, 5]);
  expect(limits(8, 8 + 1e-10)[0]).toBe(5);
  expect(limits(4, 10)[0]).toBe(5);
});
it("validates the reflected second guide and protects it from splits", () => {
  const model = seedModel(14);
  const smooth = "body/starboard-shoulder",
    corner = "body/starboard-wing-tip";
  const guide = boundaryGuides(model, smooth, corner)[0];
  const second = {
    guide: boundaryGuides(model, corner, smooth)[0],
    reach: 0.15,
  };
  const c = { smooth, corner, guide, reach: 0.1, second };
  const twin = mirror(model, c);
  for (const item of [c, twin]) {
    const face = model.faces.find(
      (f) => f.nodes.includes(item.smooth) && f.nodes.includes(item.corner),
    );
    if (!face) throw Error("missing side");
    face.curves = [item];
  }
  expect(validateModel(model).issues).toEqual([]);
  expect(curveControl(c, model.nodes, true).x).toBe(
    -curveControl(twin, model.nodes, true).x,
  );
  expect(splitEdge(model, [corner, second.guide], 0.5, "cut").ok).toBe(false);
  second.reach += 0.01;
  expect(validateModel(model).valid).toBe(false);
});
function arch(y: number, sign: number, dx = 2) {
  const model = seedModel(14);
  model.nodes = [
    node("s", 0, y),
    node("e", 10, y),
    node("g", -dx, y - 4 * sign),
    node("h", 10 + dx, y - 4 * sign),
    node("v", 5, y - 3 * sign),
  ];
  return outlineSides(model, {
    ...model.faces[0],
    nodes: ["s", "e", "v"],
    curves: [curve],
  });
}
it("detects area between opposing cubic arcs while allowing tangency", () => {
  const a = arch(0, 1);
  expect(simpleOutline(a)).toBe(true);
  expect(outlinesOverlap(a, arch(6, -1))).toBe(false);
  expect(outlinesOverlap(a, arch(5.99, -1))).toBe(true);
});

it("rejects an interior cusp and a self crossing", () => {
  expect(simpleOutline(arch(0, 1, 10))).toBe(false);
  expect(simpleOutline(arch(0, 1, 11))).toBe(false);
});
it("checks interior face-plane height and permits controls beyond the limit", () => {
  const model = seedModel(14);
  const v = node("v", 5, -3);
  model.nodes = [
    node("s", 0, 0),
    node("e", 10, 0),
    node("g", -2, -4),
    node("h", 12, -4),
    v,
  ];
  model.nodes[0].z = model.nodes[1].z = 61;
  v.z = 58;
  const face = model.faces[0];
  face.nodes = ["s", "e", "v"];
  face.curves = [curve];
  model.faces = [
    face,
    { ...face, nodes: ["s", "g", "v"], curves: [] },
    { ...face, nodes: ["e", "h", "v"], curves: [] },
  ];
  expect(curveProblem(model, face)).toBeNull();
  v.z = 57.99;
  expect(curveProblem(model, face)).toMatch(/64 WU/);
});
