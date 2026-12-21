import { expect, it, vi } from "vitest";
import { hitTestFace, seedModel } from "./body";
import { projectMeshStamp } from "./mesh-stamp-projection";
import { meshOutlines, resolveFaces } from "./model";
import {
  distanceSquared,
  faceExtrema,
  outlineData,
  traceOutline,
} from "./outline";
import { decodeModel, serializeModel } from "./saved-model";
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

it("reopens mirrored cubics with ordered controls in clipping, picks and artwork", () => {
  const model = seedModel(14);
  for (const n of model.nodes) n.z = n.id === "body/spine" ? 5 : 0;
  const p = { x: 11, y: 8 };
  expect(hitTestFace(resolveFaces(model), p)).toBeNull();
  for (const side of ["port", "starboard"]) {
    const smooth = `body/${side}-shoulder`;
    const corner = `body/${side}-wing-tip`;
    const face = model.faces.find(
      (f) => f.nodes.includes(smooth) && f.nodes.includes(corner),
    );
    if (!face) throw new Error("Missing wing");
    face.curves = [
      {
        smooth,
        corner,
        guide: "body/nose",
        reach: 0.2,
        second: { guide: `body/${side}-wing-root`, reach: 0.5 },
      },
    ];
  }
  const result = decodeModel(serializeModel(model) ?? "");
  if (result.kind !== "valid") throw new Error(JSON.stringify(result));
  const faces = resolveFaces(result.model);
  const face = faces[8];
  expect(hitTestFace(faces, p)).toBe(8);
  expect(hitTestFace(faces, { x: -11, y: 8 })).toBe(1);
  expect(face.vertices[1].control?.x).toBeCloseTo(16.8);
  expect(face.vertices[1].control2?.x).toBeCloseTo(8.5);
  expect(faces[1].vertices[1].control?.x).toBeCloseTo(-8.5);
  expect(Math.max(...faceExtrema(face).map((v) => v.x))).toBeGreaterThan(14);
  expect(
    distanceSquared({ x: 12.1125, y: 8.3 }, face.vertices[1], face.vertices[2]),
  ).toBeCloseTo(0, 10);
  expect(outlineData(meshOutlines(result.model, "body")[0])).toContain(
    " C 8.5 13 16.8",
  );
  const pieces = projectMeshStamp(faces, {
    ...p,
    width: 1,
    height: 1,
    rotation: 0,
  });
  expect(pieces.find((piece) => piece.faceId === face.id)?.clip).toEqual(
    face.vertices,
  );
  // The wing plane passes through (0,0,5), (14,0,0) and (7,13,0).
  expect(face.vertices[1].control?.z).toBeCloseTo(
    5 * (1 - 16.8 / 14 - 4.8 / 26),
  );
  expect(face.vertices[1].control2?.z).toBeCloseTo(
    5 * (1 - 8.5 / 14 - 13 / 26),
  );
  const ctx = {
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    quadraticCurveTo: vi.fn(),
    bezierCurveTo: vi.fn(),
  };
  traceOutline(ctx, face.vertices);
  expect(ctx.bezierCurveTo).toHaveBeenCalledWith(
    16.8,
    expect.closeTo(4.8),
    8.5,
    13,
    7,
    13,
  );
  expect(toSvgMaster(result.model)).toContain(" C ");
});
