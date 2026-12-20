import { expect, it } from "vitest";
import { hitTestFace, seedModel } from "./body";
import { projectMeshStamp } from "./mesh-stamp-projection";
import { meshOutlines, resolveFaces } from "./model";
import { distanceSquared, faceExtrema, outlineData } from "./outline";
import { toSvgMaster } from "./svg-master";

it("includes the bow beyond its chord in hits, bounds, stamp clipping and SVG", () => {
  const model = seedModel();
  const p = { x: -12, y: -10 };
  expect(hitTestFace(resolveFaces(model), p)).toBeNull();
  for (const side of ["port", "starboard"]) {
    const smooth = `body/${side}-shoulder`;
    const face = model.faces.find(
      (f) => f.nodes.includes(smooth) && f.nodes.includes("body/nose"),
    );
    if (!face) throw new Error("Missing shoulder");
    face.curves = [
      { smooth, corner: "body/nose", guide: `body/${side}-wing-tip`, reach: 1 },
    ];
  }
  const faces = resolveFaces(model);
  expect(hitTestFace(faces, p)).toBe(0);
  const [a, b, c] = faces[0].vertices;
  expect(distanceSquared({ x: -14, y: -12.5 }, b, c)).toBeCloseTo(0);
  expect(Math.min(...faceExtrema(faces[0]).map((v) => v.x))).toBeCloseTo(
    -15.75,
  );
  expect(outlineData(meshOutlines(model, "body")[0])).toContain(" Q ");
  const pieces = projectMeshStamp(faces, {
    ...p,
    width: 1,
    height: 1,
    rotation: 0,
  });
  expect(pieces.find((piece) => piece.faceId === faces[0].id)?.clip).toEqual([
    a,
    b,
    c,
  ]);
  expect(toSvgMaster(model)).toContain(" Q ");
});

it.each([0, 5])(
  "derives bow relief on the face plane at spine height %i",
  (height) => {
    const model = seedModel();
    for (const node of model.nodes)
      node.z = node.id === "body/spine" ? height : 0;
    const original = resolveFaces(model)[0];
    model.faces[0].curves = [
      {
        smooth: "body/port-shoulder",
        corner: "body/nose",
        guide: "body/port-wing-tip",
        reach: 0.65,
      },
    ];
    const face = resolveFaces(model)[0];
    expect(face.normal).toEqual(original.normal);
    expect(face.shade).toEqual(original.shade);
    const low = Math.min(...faceExtrema(face).map((v) => v.z));
    expect(low).toBeCloseTo(height === 0 ? 0 : -1.69, 2);
  },
);
