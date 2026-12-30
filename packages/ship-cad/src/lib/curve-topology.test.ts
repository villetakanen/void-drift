import { expect, it } from "vitest";
import { assessAddFace } from "./add-face";
import { seedModel } from "./body";
import { curveTarget, pullCurve } from "./curve-geometry";
import { validateModel } from "./model-validity";
import { removeFace } from "./remove-face";
import { splitEdge } from "./split-edge";

const seed = seedModel(14);
const shoulder = "body/starboard-shoulder",
  nose = "body/nose",
  wing = "body/starboard-wing-tip";
const target = curveTarget(seed, shoulder, nose);
if (!target) throw new Error("Missing bow target");
const model = pullCurve(seed, target, 0.65).model;

it("transfers both bow curves when their owners are split", () => {
  const edit = splitEdge(model, ["body/spine", nose], 0.5, "cut");
  if (!edit.ok) throw new Error(edit.reason);
  expect(
    edit.model.faces.filter((f) => f.curves?.length).map((f) => f.curves),
  ).toEqual(model.faces.filter((f) => f.curves?.length).map((f) => f.curves));
  expect(validateModel(edit.model).valid).toBe(true);
});
it("protects the curved edge and its straight guide", () => {
  for (const end of [nose, wing])
    expect(splitEdge(model, [shoulder, end], 0.5, "cut").ok).toBe(false);
  expect(
    assessAddFace(
      model,
      "body",
      [
        { kind: "node", id: shoulder },
        { kind: "node", id: nose },
        { kind: "position", x: 30, y: -20 },
      ],
      "add",
    ).ok,
  ).toBe(false);
  expect(removeFace(model, "body/face:port-shoulder:port-wing-tip")).toBe(
    model,
  );
});
it("allows deleting the curved owners together", () => {
  const next = removeFace(model, "body/face:nose:port-shoulder");
  expect(next.faces.flatMap((f) => f.curves ?? [])).toEqual([]);
  expect(validateModel(next).valid).toBe(true);
});
