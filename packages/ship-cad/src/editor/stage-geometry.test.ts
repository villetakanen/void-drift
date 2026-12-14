import { describe, expect, it } from "vitest";
import { seedModel } from "../lib/body";
import { addCockpit } from "../lib/cockpit";
import { resolveFaces } from "../lib/model";
import { decodeModel } from "../lib/saved-model";
import { hitTestElement } from "../lib/selection-model";
import { intersects, stageGeometry } from "./stage-geometry";

describe("stage geometry", () => {
  it("bounds a circle by its exact diameter without polygon outlines", () => {
    const model = seedModel();
    const [disc] = stageGeometry(
      {
        ...model,
        parts: [
          {
            kind: "circle",
            id: "base",
            name: "Base",
            x: 7,
            y: -3,
            radius: 2,
            colormap: "weapon",
            appearance: "raised",
          },
          ...model.parts,
        ],
      },
      resolveFaces(model),
    );
    expect(disc).toMatchObject({
      bounds: { minX: 5, maxX: 9, minY: -5, maxY: -1 },
      shapes: [],
      faces: [],
    });
  });

  it("excludes opaque artwork from bounds and hit testing", () => {
    const known = addCockpit(seedModel(), [], "visor");
    const [mesh, visor] = known.parts;
    const far = { x: 60, y: 60 };
    const future = { kind: "future", id: "hidden", cockpit: "aegis", ...far };
    const result = decodeModel(
      JSON.stringify({
        ...known,
        version: "1.5.2",
        parts: [mesh, future, visor],
      }),
    );
    if (result.kind !== "valid") throw Error(result.kind);
    const { model } = result;
    expect(stageGeometry(model, resolveFaces(model))).toEqual(
      stageGeometry(known, resolveFaces(known)),
    );
    expect(hitTestElement(model, far, "mesh", 1)).toBeNull();
    expect(hitTestElement(model, { x: 0, y: 0 }, "mesh", 1)).toEqual({
      kind: "mesh",
      id: "visor",
    });
  });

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
