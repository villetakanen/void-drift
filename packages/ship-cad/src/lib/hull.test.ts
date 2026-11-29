import { describe, expect, it } from "vitest";
import { shipColors } from "./colormaps";
import {
  clampShoulderWidth,
  clampSpineHeight,
  DEFAULT_HEIGHT,
  DEFAULT_SHOULDER_WIDTH,
  faceCentroid,
  HEIGHT_MAX,
  HEIGHT_MIN,
  HEIGHT_STEP,
  hitTestHullFace,
  hullBounds,
  hullFaces,
  hullOutline,
  mirrorFaceIndex,
  SHOULDER_MAX,
  SHOULDER_MIN,
  SHOULDER_Y,
  screenToCad,
} from "./hull";
import { heightSchema, shoulderWidthSchema } from "./hull-schema";

describe("authoring coordinates", () => {
  it("clamps and snaps finite heights", () => {
    expect(clampSpineHeight(99)).toBe(12);
    expect(clampSpineHeight(-99)).toBe(-12);
    expect(clampSpineHeight(1.3)).toBe(1.5);
    expect(clampSpineHeight(-0.1)).toBe(0);
    for (const value of [NaN, Infinity, -Infinity])
      expect(() => clampSpineHeight(value)).toThrow(RangeError);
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

describe("seeded hull", () => {
  it.each([SHOULDER_MIN, DEFAULT_SHOULDER_WIDTH, SHOULDER_MAX])(
    "tiles a mirrored silhouette with positive winding at width %s",
    (width) => {
      const outline = hullOutline(width);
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
        const faces = hullFaces(height, width);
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
    const before = hullOutline(SHOULDER_MIN);
    const after = hullOutline(SHOULDER_MAX);
    for (let i = 0; i < before.length; i++) {
      if (i === 1 || i === before.length - 1) {
        expect(after[i]).toEqual({
          ...before[i],
          x: before[i].x * (SHOULDER_MAX / SHOULDER_MIN),
        });
      } else {
        expect(after[i]).toEqual(before[i]);
      }
    }
    const beforeFaces = hullFaces(HEIGHT_MAX, SHOULDER_MIN);
    const afterFaces = hullFaces(HEIGHT_MAX, SHOULDER_MAX);
    beforeFaces.forEach((face, i) => {
      face.vertices.forEach((vertex, j) => {
        const changedShoulder =
          j !== 0 && vertex.y === SHOULDER_Y && vertex.x !== 0;
        if (!changedShoulder) expect(afterFaces[i].vertices[j]).toEqual(vertex);
      });
    });
  });

  it("clamps finite shoulder inputs and rejects invalid geometry inputs", () => {
    expect(clampShoulderWidth(-100)).toBe(SHOULDER_MIN);
    expect(clampShoulderWidth(100)).toBe(SHOULDER_MAX);
    expect(clampShoulderWidth(10.25)).toBe(10.25);
    for (const value of [NaN, Infinity, -Infinity]) {
      expect(() => clampShoulderWidth(value)).toThrow();
      expect(() => hullOutline(value)).toThrow();
    }
    expect(() => hullFaces(0, SHOULDER_MIN - 1)).toThrow();
    expect(() => hullFaces(0, SHOULDER_MAX + 1)).toThrow();
    expect(shoulderWidthSchema.safeParse("14").success).toBe(false);
    expect(hullFaces(0)).toEqual(hullFaces(0, DEFAULT_SHOULDER_WIDTH));
  });

  it("uses only ship ramp colors over the entire supported height range", () => {
    expect([HEIGHT_MIN, HEIGHT_MAX, HEIGHT_STEP]).toEqual([-12, 12, 0.5]);
    for (const width of [SHOULDER_MIN, DEFAULT_SHOULDER_WIDTH, SHOULDER_MAX]) {
      for (
        let height = HEIGHT_MIN;
        height <= HEIGHT_MAX;
        height += HEIGHT_STEP
      ) {
        for (const { shade, color } of hullFaces(height, width)) {
          expect(Number.isInteger(shade)).toBe(true);
          expect(shade).toBeGreaterThanOrEqual(0);
          expect(shade).toBeLessThanOrEqual(10);
          expect(color).toBe(shipColors[shade]);
        }
      }
    }
  });

  it.each([-12.5, 12.5, 0.25, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects an invalid height of %s",
    (height) => expect(() => hullFaces(height)).toThrow(),
  );

  it("does not coerce a string to a numeric height", () => {
    expect(heightSchema.safeParse("0").success).toBe(false);
  });

  it("uses the neutral middle color at the flat default", () => {
    expect(DEFAULT_HEIGHT).toBe(0);
    for (const face of hullFaces(DEFAULT_HEIGHT)) {
      expect(face.shade).toBe(5);
      expect(face.color).toBe("lch(60.5% 23.8 222.5)");
    }
  });

  it("reverses the brighter side between a ridge and a valley", () => {
    const ridge = hullFaces(HEIGHT_MAX);
    const valley = hullFaces(HEIGHT_MIN);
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
  it.each([SHOULDER_MIN, DEFAULT_SHOULDER_WIDTH, SHOULDER_MAX])(
    "hits each face at its centroid for width %s",
    (width) => {
      const faces = hullFaces(0, width);
      faces.forEach((face, i) => {
        expect(hitTestHullFace(faces, faceCentroid(face))).toBe(i);
        expect(mirrorFaceIndex(faces.length, i)).toBe(9 - i);
      });
      expect(hitTestHullFace(faces, { x: 0, y: 0 })).not.toBeNull();
      expect(hitTestHullFace(faces, { x: 100, y: 100 })).toBeNull();
    },
  );
  it("calculates live plan and relief bounds", () => {
    expect(hullBounds(hullOutline(14), 0)).toEqual({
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
    expect(hullBounds(hullOutline(28), 12).width).toBe(56);
    expect(hullBounds(hullOutline(4), -12)).toMatchObject({
      width: 14,
      minZ: -12,
      maxZ: 0,
      relief: 12,
    });
    expect(hullBounds(hullOutline(14), 12)).toMatchObject({
      minZ: 0,
      maxZ: 12,
      relief: 12,
    });
  });
});
