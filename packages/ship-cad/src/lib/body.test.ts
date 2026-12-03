import { describe, expect, it } from "vitest";
import {
  bodyBounds,
  bodyOutline,
  DEFAULT_SHOULDER_WIDTH,
  faceCentroid,
  hitTestFace,
  SHOULDER_Y,
  screenToCad,
  seedModel,
  shoulderWidthSchema,
} from "./body";
import { shipColors } from "./colormaps";
import { meshOutlines, resolveFaces } from "./model";
import {
  DEFAULT_HEIGHT,
  HEIGHT_MAX,
  HEIGHT_MIN,
  HEIGHT_STEP,
  heightSchema,
  MIRROR_X_MIN,
  type Model,
  modelSchema,
  X_MAX,
} from "./model-schema";
import { modelProblem } from "./model-validity";
import { AXIS_LIMITS, snapToStep } from "./node-position";

// Heights with only the spine node raised or lowered.
const spine = (z: number) => ({ "body/spine": z });

// The seeded model with some nodes moved to a height.
const shaped = (
  heights: Record<string, number> = {},
  width = DEFAULT_SHOULDER_WIDTH,
): Model => {
  const model = seedModel(width);
  return {
    ...model,
    nodes: model.nodes.map((node) =>
      node.id in heights ? { ...node, z: heights[node.id] } : node,
    ),
  };
};
// The faces of a shaped model, refusing one that breaks the Validity rule.
const bodyFaces = (model: Model = seedModel()) => {
  const problem = modelProblem(modelSchema.parse(model));
  if (problem) throw new RangeError(problem);
  return resolveFaces(model);
};
const bodyNodes = (model: Model = seedModel()) => {
  bodyFaces(model);
  return model.nodes;
};

describe("authoring coordinates", () => {
  it("snaps values to a step with halves rounding up", () => {
    const { step } = AXIS_LIMITS.z;
    expect(snapToStep(1.3, step)).toBe(1.5);
    expect(snapToStep(1.25, step)).toBe(1.5);
    expect(Object.is(snapToStep(-0.1, step), 0)).toBe(true);
    expect(snapToStep(10.4, AXIS_LIMITS.x.step)).toBe(10.5);
  });
  it("converts centered CSS pixels and rejects invalid inputs", () => {
    expect(screenToCad(480, 320, 960, 640, 8)).toEqual({ x: 0, y: 0 });
    expect(screenToCad(464, 344, 960, 640, 8)).toEqual({ x: -2, y: 3 });
    for (const args of [
      [NaN, 0, 1, 1, 1],
      [0, Infinity, 1, 1, 1],
      [0, 0, Infinity, 1, 1],
      [0, 0, 1, NaN, 1],
      [0, 0, 1, 1, 0],
      [0, 0, 1, 1, -1],
    ]) {
      expect(() =>
        screenToCad(args[0], args[1], args[2], args[3], args[4]),
      ).toThrow(RangeError);
    }
  });
});

describe("seeded model", () => {
  it.each([MIRROR_X_MIN, DEFAULT_SHOULDER_WIDTH, X_MAX])(
    "tiles a mirrored silhouette with positive winding at width %s",
    (width) => {
      const outline = bodyOutline(width);
      expect(outline).toEqual([
        { x: 0, y: -24 },
        { x: -width, y: SHOULDER_Y },
        { x: -7, y: 13 },
        { x: -4, y: 13 },
        { x: -4, y: 20 },
        { x: 0, y: 20 },
        { x: 4, y: 20 },
        { x: 4, y: 13 },
        { x: 7, y: 13 },
        { x: width, y: SHOULDER_Y },
      ]);
      for (const height of [HEIGHT_MIN, 0, HEIGHT_MAX]) {
        const faces = bodyFaces(shaped(spine(height), width));
        expect(faces).toHaveLength(outline.length);
        faces.forEach((face, index) => {
          const [ridge, a, b] = face.vertices;
          expect(ridge).toEqual({ x: 0, y: SHOULDER_Y, z: height });
          expect(a).toEqual({ ...outline[(index + 1) % outline.length], z: 0 });
          expect(b).toEqual({ ...outline[index], z: 0 });
          expect(face.side).toBe(
            index < outline.length / 2 ? "port" : "starboard",
          );
          expect(
            (a.x - ridge.x) * (b.y - ridge.y) -
              (a.y - ridge.y) * (b.x - ridge.x),
          ).toBeGreaterThan(0);
        });
      }
    },
  );

  it("moves only the shoulders and their mirrored faces' shared vertices", () => {
    const before = bodyOutline(MIRROR_X_MIN);
    const after = bodyOutline(X_MAX);
    for (let i = 0; i < before.length; i++) {
      if (i === 1 || i === before.length - 1) {
        expect(after[i]).toEqual({
          ...before[i],
          x: before[i].x * (X_MAX / MIRROR_X_MIN),
        });
      } else {
        expect(after[i]).toEqual(before[i]);
      }
    }
    const beforeFaces = bodyFaces(shaped(spine(HEIGHT_MAX), MIRROR_X_MIN));
    const afterFaces = bodyFaces(shaped(spine(HEIGHT_MAX), X_MAX));
    beforeFaces.forEach((face, i) => {
      face.vertices.forEach((vertex, j) => {
        const changedShoulder =
          j !== 0 && vertex.y === SHOULDER_Y && vertex.x !== 0;
        if (!changedShoulder) expect(afterFaces[i].vertices[j]).toEqual(vertex);
      });
    });
  });

  it("rejects invalid seed widths and geometry inputs", () => {
    for (const value of [NaN, Infinity, -Infinity, 0, -1, X_MAX + 0.25])
      expect(() => bodyOutline(value)).toThrow();
    expect(() => bodyFaces(shaped({}, MIRROR_X_MIN - 1))).toThrow();
    expect(() => bodyFaces(shaped({}, X_MAX + 1))).toThrow();
    expect(shoulderWidthSchema.safeParse("14").success).toBe(false);
    expect(bodyFaces()).toEqual(bodyFaces(shaped({}, DEFAULT_SHOULDER_WIDTH)));
  });

  it("uses only ship ramp colors over the entire supported height range", () => {
    expect([HEIGHT_MIN, HEIGHT_MAX, HEIGHT_STEP]).toEqual([-12, 12, 0.5]);
    for (const width of [MIRROR_X_MIN, DEFAULT_SHOULDER_WIDTH, X_MAX]) {
      for (
        let height = HEIGHT_MIN;
        height <= HEIGHT_MAX;
        height += HEIGHT_STEP
      ) {
        for (const { shade, color } of bodyFaces(
          shaped(spine(height), width),
        )) {
          expect(Number.isInteger(shade)).toBe(true);
          expect(shade).toBeGreaterThanOrEqual(0);
          expect(shade).toBeLessThanOrEqual(10);
          expect(color).toBe(shipColors[shade]);
        }
      }
    }
  });

  it.each([-12.5, 12.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects an invalid height of %s",
    (height) => expect(() => bodyFaces(shaped(spine(height)))).toThrow(),
  );

  it("holds any height in range, off the edit step included", () => {
    const model = shaped(spine(3.12));
    expect(modelSchema.parse(model)).toEqual(model);
    expect(bodyNodes(model).find((n) => n.id === "body/spine")?.z).toBe(3.12);
    expect(heightSchema.safeParse(0.25).success).toBe(true);
  });

  it("stores the seeded mesh, its nodes from the nose and its faces", () => {
    const model = seedModel();
    expect(modelSchema.parse(model)).toEqual(model);
    expect(model.parts).toEqual([
      { kind: "mesh", id: "body", name: "Hull", colormap: "ship" },
    ]);
    expect(model.panels).toEqual([]);
    expect(model.nodes[0].id).toBe("body/nose");
    expect(model.nodes.at(-1)?.id).toBe("body/spine");
    for (const face of model.faces) {
      expect(face.mesh).toBe("body");
      expect(face.nodes[0]).toBe("body/spine");
    }
    // The stored model holds no derived fact.
    expect(Object.keys(model.faces[0]).sort()).toEqual(["id", "mesh", "nodes"]);
    // Its outline is its perimeter from the nose.
    expect(meshOutlines(model, "body")).toEqual([
      bodyOutline(DEFAULT_SHOULDER_WIDTH),
    ]);
  });

  it("does not coerce a string to a numeric height", () => {
    expect(heightSchema.safeParse("0").success).toBe(false);
  });

  it("uses the neutral middle color at the flat default", () => {
    expect(DEFAULT_HEIGHT).toBe(0);
    for (const face of bodyFaces()) {
      expect(face.shade).toBe(5);
      expect(face.color).toBe("lch(60.5% 23.8 222.5)");
    }
  });

  it("reverses the brighter side between a ridge and a valley", () => {
    const ridge = bodyFaces(shaped(spine(HEIGHT_MAX)));
    const valley = bodyFaces(shaped(spine(HEIGHT_MIN)));
    for (const i of [0, 1, 3]) {
      const mirror = ridge.length - 1 - i;
      expect(ridge[i].shade).toBeLessThan(ridge[mirror].shade);
      expect(valley[mirror].shade).toBeLessThan(valley[i].shade);
    }
    // Horizontal inset edges and the transom produce matching mirrored planes.
    for (const i of [2, 4]) {
      const mirror = ridge.length - 1 - i;
      expect(ridge[i].shade).toBe(ridge[mirror].shade);
      expect(valley[i].shade).toBe(valley[mirror].shade);
    }
  });
});

describe("selection geometry", () => {
  it.each([MIRROR_X_MIN, DEFAULT_SHOULDER_WIDTH, X_MAX])(
    "hits each face at its centroid for width %s",
    (width) => {
      const faces = bodyFaces(shaped({}, width));
      faces.forEach((face, i) => {
        expect(hitTestFace(faces, faceCentroid(face))).toBe(i);
      });
      expect(hitTestFace(faces, { x: 0, y: 0 })).not.toBeNull();
      expect(hitTestFace(faces, { x: 100, y: 100 })).toBeNull();
    },
  );
  it("calculates live plan and relief bounds", () => {
    expect(bodyBounds(bodyOutline(14))).toEqual({
      minX: -14,
      maxX: 14,
      width: 28,
      minY: -24,
      maxY: 20,
      length: 44,
      minZ: 0,
      maxZ: 0,
      relief: 0,
    });
    expect(bodyBounds(bodyOutline(28)).width).toBe(56);
    const relief = (heights: Record<string, number>, width = 14) =>
      bodyBounds(bodyNodes(shaped(heights, width)));
    expect(relief(spine(-12), 4)).toMatchObject({
      width: 14,
      minZ: -12,
      maxZ: 0,
      relief: 12,
    });
    expect(relief(spine(12))).toMatchObject({ minZ: 0, maxZ: 12, relief: 12 });
    expect(relief({ "body/nose": 3, "body/spine": -1.5 })).toMatchObject({
      minZ: -1.5,
      maxZ: 3,
      relief: 4.5,
    });
    expect(() => bodyBounds([])).toThrow(RangeError);
  });
});

describe("node heights", () => {
  it("gives every node its own height and keeps every x and y", () => {
    const flat = bodyNodes();
    const raised = bodyNodes(
      shaped({
        "body/nose": 3,
        "body/port-shoulder": -1.5,
        "body/starboard-shoulder": -1.5,
      }),
    );
    expect(flat.every((node) => node.z === 0)).toBe(true);
    raised.forEach((node, i) => {
      expect({ x: node.x, y: node.y }).toEqual({ x: flat[i].x, y: flat[i].y });
      const expected =
        node.id === "body/nose" ? 3 : node.id.endsWith("-shoulder") ? -1.5 : 0;
      expect(node.z).toBe(expected);
    });
  });

  it("puts each face vertex at its node's height and reshades the faces", () => {
    const heights = { "body/port-shoulder": 6, "body/starboard-shoulder": 6 };
    const nodes = bodyNodes(shaped(heights));
    const zOf = new Map(nodes.map((node) => [`${node.x},${node.y}`, node.z]));
    const faces = bodyFaces(shaped(heights));
    for (const face of faces)
      for (const vertex of face.vertices)
        expect(vertex.z).toBe(zOf.get(`${vertex.x},${vertex.y}`));
    const flat = bodyFaces();
    expect(faces.map((face) => face.shade)).not.toEqual(
      flat.map((face) => face.shade),
    );
    for (const face of faces) expect(face.color).toBe(shipColors[face.shade]);
  });

  it("rejects mirror twins at different heights and out-of-range heights", () => {
    expect(() => bodyNodes(shaped({ "body/port-shoulder": 2 }))).toThrow(
      RangeError,
    );
    expect(() =>
      bodyNodes(
        shaped({ "body/port-shoulder": 2, "body/starboard-shoulder": 1 }),
      ),
    ).toThrow(RangeError);
    expect(() => bodyNodes(shaped({ "body/nose": 12.5 }))).toThrow();
  });
});
