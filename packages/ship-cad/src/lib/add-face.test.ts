import { describe, expect, it } from "vitest";
import {
  type AddFacePoint,
  assessAddFace,
  snapAddFacePosition,
} from "./add-face";
import { seedModel } from "./body";
import { faceTwin } from "./model";
import { validateModel } from "./model-validity";

const node = (id: string): AddFacePoint => ({ kind: "node", id: `body/${id}` });
const pos = (x: number, y: number): AddFacePoint => ({
  kind: "position",
  x,
  y,
});

describe("Add Face", () => {
  it("snaps and clamps positions", () => {
    expect(snapAddFacePosition({ x: 0.2, y: 70 })).toEqual({ x: 0.25, y: 64 });
  });
  it("adds a detached mirrored pair, retaining point identities and winding", () => {
    const model = seedModel();
    const before = structuredClone(model);
    const result = assessAddFace(
      model,
      "body",
      [pos(-10, 25), pos(-8, 25), pos(-9, 27)],
      "test",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(model).toEqual(before);
    expect(result.model.nodes).toHaveLength(model.nodes.length + 6);
    expect(result.faces).toHaveLength(2);
    expect(faceTwin(result.model, result.faces[0])).toBe(result.faces[1]);
    expect(validateModel(result.model).valid).toBe(true);
    expect(result.points).toEqual([
      result.model.nodes.at(-6)?.id,
      result.model.nodes.at(-4)?.id,
      result.model.nodes.at(-2)?.id,
    ]);
  });
  it("reuses snapped target nodes and their heights before making any node", () => {
    const model = seedModel();
    const result = assessAddFace(
      model,
      "body",
      [pos(-7.1, 13), pos(-4, 13), pos(-7, 17)],
      "test",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.points.slice(0, 2)).toEqual([
      "body/port-wing-tip",
      "body/port-wing-root",
    ]);
    expect(result.model.nodes).toHaveLength(model.nodes.length + 2);
  });
  it("makes a self-mirror face and reuses mirrored new positions", () => {
    const result = assessAddFace(
      seedModel(),
      "body",
      [pos(-2, 25), pos(2, 25), pos(0, 27)],
      "test",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.faces).toHaveLength(1);
    expect(result.model.nodes).toHaveLength(seedModel().nodes.length + 3);
    expect(faceTwin(result.model, result.faces[0])).toBe(result.faces[0]);
  });
  it("checks existing faces against the twin even in an asymmetric mesh", () => {
    const seed = seedModel();
    const model = {
      ...seed,
      faces: seed.faces.filter(
        (face) =>
          face.id === "body/face:starboard-wing-root:starboard-wing-tip",
      ),
    };
    const result = assessAddFace(
      model,
      "body",
      [node("spine"), node("port-wing-tip"), node("port-wing-root")],
      "test",
    );
    expect(result).toEqual({ ok: false, reason: "This face already exists." });
    const overlap = assessAddFace(
      model,
      "body",
      [pos(-3, 10), pos(-4, 11), pos(-4, 12)],
      "test",
    );
    expect(overlap).toEqual({
      ok: false,
      reason: "This face would overlap another face of the mesh.",
    });
  });
  it("inserts at the end of the target run, including an empty mesh", () => {
    const body = seedModel();
    const model = {
      ...body,
      parts: [
        {
          kind: "mesh" as const,
          id: "empty",
          name: "Mesh",
          colormap: "ship" as const,
        },
        ...body.parts,
      ],
    };
    const result = assessAddFace(
      model,
      "empty",
      [pos(-10, 25), pos(-8, 25), pos(-9, 27)],
      "test",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(
      result.model.nodes.slice(0, 6).every((item) => item.mesh === "empty"),
    ).toBe(true);
    expect(
      result.model.faces.slice(0, 2).every((item) => item.mesh === "empty"),
    ).toBe(true);
    expect(result.model.nodes.slice(6)).toEqual(model.nodes);
  });
  it("refuses lines, duplicates, overlap and folds without mutation", () => {
    const model = seedModel();
    const before = structuredClone(model);
    const cases: [AddFacePoint[], string][] = [
      [[pos(-10, 25), pos(-9, 25), pos(-8, 25)], "These points are in a line."],
      [
        [node("spine"), node("port-wing-tip"), node("port-wing-root")],
        "This face already exists.",
      ],
      [
        [node("port-wing-tip"), node("port-wing-root"), pos(-3, 10)],
        "This face would overlap another face of the mesh.",
      ],
      [
        [pos(-10, 25), pos(2, 25), pos(-3, 28)],
        "This face would overlap its mirror twin.",
      ],
    ];
    for (const [points, reason] of cases)
      expect(
        assessAddFace(
          model,
          "body",
          points as [AddFacePoint, AddFacePoint, AddFacePoint],
          "test",
        ),
      ).toEqual({ ok: false, reason });
    expect(model).toEqual(before);
  });
});
