import { expect, it } from "vitest";
import { seedModel } from "./body";
import {
  curveControl,
  curveTarget,
  pullCurve,
  refinementTargets,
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
it("refines the reach and preserves mirrored guide relationships on reload", () => {
  const curved = pullCurve(model, target, 0.65).model;
  const choice = refinementTargets(curved, { ...target, reach: 0.65 }).find(
    (candidate) =>
      candidate.smooth === target.smooth && candidate.guide === target.guide,
  );
  expect(choice).toBeDefined();
  if (!choice) throw new Error("Missing refinement");
  const refined = pullCurve(curved, choice, 0.5);
  expect(refined.reason).toBeNull();
  const reopened = decodeModel(serializeModel(refined.model) ?? "");
  expect(reopened.kind).toBe("valid");
  if (reopened.kind !== "valid") throw new Error("Cannot reopen refinement");
  expect(reopened.model).toEqual(refined.model);
  expect(
    reopened.model.faces.flatMap((f) => f.curves ?? []).map((c) => c.reach),
  ).toEqual([0.5, 0.5]);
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

it("selects a junction guide and follows only that neighbour after swapping smooth ends", () => {
  const target = curveTarget(
    model,
    "body/starboard-shoulder",
    "body/starboard-wing-tip",
  );
  if (!target) throw new Error("Missing junction target");
  const curved = pullCurve(model, target, 0.2).model;
  for (const sign of [1, -1]) {
    const ids = ["a", "b"].map((name, i) => {
      const id = `junction/${sign}/${name}`;
      curved.nodes.push({
        id,
        mesh: "body",
        mirror: `junction/${-sign}/${name}`,
        x: sign * 22,
        y: i ? 4 : -4,
        z: 0,
      });
      return id;
    });
    const shoulder = `body/${sign > 0 ? "starboard" : "port"}-shoulder`;
    curved.faces.push({
      ...curved.faces[0],
      id: `junction/${sign}`,
      nodes: sign > 0 ? [shoulder, ids[0], ids[1]] : [shoulder, ids[1], ids[0]],
      curves: [],
    });
  }
  expect(validateModel(curved).issues).toEqual([]);
  const choices = refinementTargets(curved, { ...target, reach: 0.2 });
  const junctionChoices = choices.filter(
    (choice) => choice.smooth === target.smooth,
  );
  expect(junctionChoices.map((choice) => choice.guide)).toEqual(
    expect.arrayContaining([target.guide, "junction/1/a", "junction/1/b"]),
  );
  expect(choices.some((choice) => choice.smooth === target.corner)).toBe(true);
  const choice = junctionChoices.find(
    (candidate) => candidate.guide === "junction/1/a",
  );
  if (!choice) throw new Error("Missing junction guide");
  const refined = pullCurve(curved, choice, 0.2);
  expect(refined.reason).toBeNull();
  const control = curveControl(choice, refined.model.nodes);
  const unrelated = setNodeAxis(refined.model, ["junction/1/b"], "x", 23);
  expect(curveControl(choice, unrelated.nodes)).toEqual(control);
  const moved = setNodeAxis(refined.model, [choice.guide], "x", 23);
  expect(curveControl(choice, moved.nodes)).not.toEqual(control);
  const swapped = choices.find(
    (candidate) => candidate.smooth === target.corner,
  );
  if (!swapped) throw new Error("Missing swapped smooth end");
  expect(pullCurve(refined.model, swapped, 0.2).reason).toBeNull();
});

it("limits cubic handles independently and keeps the remaining reach on conversion", () => {
  const first = curveTarget(model, "body/port-wing-tip", "body/port-shoulder");
  if (!first) throw new Error("Missing wing target");
  const quadratic = pullCurve(model, first, 0.2).model;
  const target = {
    ...first,
    reach: 0.2,
    second: { guide: "body/nose", reach: 0.15 },
  };
  const cubic = pullCurve(quadratic, target, target.reach);
  expect(cubic.reason).toBeNull();
  const curves = (m: typeof model) => m.faces.flatMap((f) => f.curves ?? []);
  expect(curves(cubic.model).map((c) => c.second?.reach)).toEqual([0.15, 0.15]);
  const limited = pullCurve(
    cubic.model,
    { ...target, second: { guide: "body/nose", reach: 100 } },
    target.reach,
  );
  expect(limited.reason).toMatch(/limit/);
  expect(curves(limited.model).map((c) => c.reach)).toEqual([0.2, 0.2]);
  const other = refinementTargets(cubic.model, target).find(
    (c) => c.smooth === target.corner,
  );
  if (!other) throw new Error("Missing second end");
  expect(other.reach).toBe(0.15);
  expect(
    curves(pullCurve(cubic.model, other, other.reach).model),
  ).toContainEqual(other);
  expect(straightenCurve(cubic.model, target).model).toEqual(model);
});
