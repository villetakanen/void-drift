import { expect, it } from "vitest";
import { seedModel } from "./body";
import {
  curveControl,
  curveTarget,
  pullCurve,
  straightenCurve,
} from "./curve-geometry";
import { withinCurveBounds } from "./curve-outline";
import { scaleMeshesXY } from "./mesh-transform";
import { validateModel } from "./model-validity";
import { setNodeAxis } from "./node-position";
import { decodeModel, serializeModel } from "./saved-model";

const model = seedModel(14);
const target = curveTarget(model, "body/starboard-shoulder", "body/nose");
if (!target) throw new Error("Missing bow target");
it("curves and straightens the mirrored bow together", () => {
  const edit = pullCurve(model, target, 0.65);
  expect(edit.reason).toBeNull();
  const curves = edit.model.faces.flatMap((f) => f.curves ?? []);
  expect(curves).toHaveLength(2);
  expect(curveControl({ ...target, reach: 0.65 }, model.nodes)).toEqual({
    x: 18.55,
    y: -8.450000000000001,
    z: 0,
  });
  expect(straightenCurve(edit.model, target).model).toEqual(model);
});
it("clamps before the nose becomes flat", () => {
  const edit = pullCurve(model, target, 3);
  expect(edit.reason).toMatch(/pointed/);
  const [curve] = edit.model.faces.flatMap((f) => f.curves ?? []);
  expect(curve.reach).toBeLessThan(24 / 13);
  expect(curve.reach).toBeCloseTo(24 / 13, 14);
  expect(validateModel(edit.model).valid).toBe(true);
});
it("rejects a missing mirror or a broken guide", () => {
  const edit = pullCurve(model, target, 0.65).model;
  const face = edit.faces.find((f) => f.curves?.length);
  if (!face?.curves) throw new Error("Missing curve");
  const [curve] = face.curves;
  face.curves = [];
  expect(validateModel(edit).valid).toBe(false);
  face.curves = [{ ...curve, guide: "missing" }];
  expect(validateModel(edit).valid).toBe(false);
});
it("checks actual X and face-plane Z extrema independently of the control", () => {
  const wide = seedModel(55);
  expect(pullCurve(wide, target, 0.25).reason).toBeNull();
  expect(pullCurve(wide, target, 1).reason).toMatch(/64 WU/);
  const tall = seedModel();
  for (const node of tall.nodes) node.z = node.id === "body/spine" ? 64 : -64;
  expect(pullCurve(tall, target, 0.65).reason).toMatch(/64 WU/);
});

it("keeps 65% reach through reopening, wing tip movement and uniform scaling", () => {
  const curved = pullCurve(model, target, 0.65).model;
  const reopened = decodeModel(serializeModel(curved) ?? "");
  if (reopened.kind !== "valid") throw new Error("Cannot reopen curved bow");
  expect(reopened.model).toEqual(curved);
  const moved = setNodeAxis(reopened.model, [target.guide], "x", 9);
  const scaled = scaleMeshesXY(moved, ["body"], 2);
  for (const [shape, factor] of [
    [moved, 1],
    [scaled, 2],
  ] as const) {
    const curves = shape.faces.flatMap((f) => f.curves ?? []);
    expect(curves.map((c) => c.reach)).toEqual([0.65, 0.65]);
    for (const curve of curves) {
      const control = curveControl(curve, shape.nodes);
      expect(Math.abs(control.x)).toBeCloseTo(17.25 * factor);
    }
  }
});

it("rejects a separate face crossing the bow outside the straight chord", () => {
  const straight = seedModel();
  for (const sign of [1, -1]) {
    const ids = [
      [11, -11],
      [16, -11],
      [11, -9],
    ].map(([x, y], i) => {
      const id = `island/${sign}/${i}`;
      straight.nodes.push({
        id,
        mesh: "body",
        mirror: `island/${-sign}/${i}`,
        x: x * sign,
        y,
        z: 0,
      });
      return id;
    });
    if (sign < 0) ids.reverse();
    straight.faces.push({
      ...straight.faces[0],
      id: `island/${sign}`,
      nodes: [ids[0], ids[1], ids[2]],
    });
  }
  expect(validateModel(straight).issues).toEqual([]);
  const curved = pullCurve(model, target, 0.65).model;
  curved.nodes = straight.nodes;
  curved.faces.push(...straight.faces.slice(model.faces.length));
  expect(validateModel(curved).issues).toContainEqual(
    expect.stringMatching(/Faces overlap: .*island/),
  );
});

it("rejects finite controls that overflow the extremum calculation", () => {
  expect(withinCurveBounds(14, 1e308, 0)).toBe(false);
  expect(withinCurveBounds(-64, 192, -64)).toBe(true);
});
