import { describe, expect, it } from "vitest";
import { seedModel } from "../lib/body";
import { resolveFaces } from "../lib/model";
import { intersects, stageGeometry } from "./stage-geometry";

describe("stage geometry", () => {
  it("keeps face bounds and outlines with their mesh as the model changes", () => {
    const model = seedModel();
    const [mesh] = stageGeometry(model, resolveFaces(model));
    expect(mesh.shapes.length).toBeGreaterThan(0);
    expect(mesh.faces).toHaveLength(model.faces.length);
    const face = mesh.faces[0];
    for (const point of face.face.vertices) {
      expect(
        intersects(face.bounds, {
          minX: point.x,
          maxX: point.x,
          minY: point.y,
          maxY: point.y,
        }),
      ).toBe(true);
    }
    const changed = { ...model, faces: model.faces.slice(1) };
    expect(stageGeometry(changed, resolveFaces(changed))[0].faces).toHaveLength(
      model.faces.length - 1,
    );
  });

  it("keeps edge-touching bounds, but rejects separated geometry", () => {
    const view = { minX: 0, maxX: 10, minY: 0, maxY: 10 };
    expect(intersects(view, { minX: 10, maxX: 12, minY: 2, maxY: 4 })).toBe(
      true,
    );
    expect(intersects(view, { minX: 10.01, maxX: 12, minY: 2, maxY: 4 })).toBe(
      false,
    );
  });
});
