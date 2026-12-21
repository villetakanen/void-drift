import { describe, expect, it } from "vitest";
import {
  groupMeshStampPieces,
  projectMeshStamp,
} from "./mesh-stamp-projection";
import type { ResolvedFace } from "./model";

type V = { x: number; y: number; z: number };
function face(
  id: string,
  nodes: [string, string, string],
  vertices: [V, V, V],
): ResolvedFace {
  return {
    id,
    nodes,
    vertices,
    mesh: "hull",
    normal: { x: 0, y: 0, z: 1 },
    side: "centre",
    automaticShade: 0,
    shade: 0,
    color: "#fff" as ResolvedFace["color"],
  };
}
const p = (x: number, y: number, z = 0): V => ({ x, y, z });
const stamp = { x: 0, y: 0, width: 2, height: 2, rotation: 0 };
const map = (m: number[], x: number, y: number) => ({
  x: m[0] * x + m[2] * y + m[4],
  y: m[1] * x + m[3] * y + m[5],
});

describe("projectMeshStamp", () => {
  it("groups coplanar triangles despite noise and opposite winding, without crossing a different mapping", () => {
    const pieces = projectMeshStamp(
      [
        face("a", ["a", "b", "c"], [p(-1, -1), p(1, -1), p(1, 1)]),
        face("b", ["a", "d", "c"], [p(-1, -1), p(-1, 1), p(1, 1)]),
      ],
      stamp,
    );
    expect(pieces).toHaveLength(2);
    pieces[1].transform[4] += 1e-12;
    const groups = groupMeshStampPieces(pieces);
    expect(groups).toHaveLength(1);
    expect(groups[0].clips).toHaveLength(2);
    const signedArea = (clip: (typeof pieces)[number]["clip"]) =>
      clip.reduce(
        (s, v, i) =>
          s +
          v.x * clip[(i + 1) % clip.length].y -
          v.y * clip[(i + 1) % clip.length].x,
        0,
      );
    expect(groups[0].clips.every((clip) => signedArea(clip) > 0)).toBe(true);
    const ridge = {
      ...pieces[1],
      transform: [
        ...pieces[1].transform,
      ] as (typeof pieces)[number]["transform"],
    };
    ridge.transform[0] += 0.1;
    expect(groupMeshStampPieces([pieces[0], ridge, pieces[1]])).toHaveLength(3);
  });
  it("projects extreme finite rotations like their reduced angle", () => {
    const f = face(
      "flat",
      ["a", "b", "c"],
      [p(-10, -10), p(10, -10), p(0, 10)],
    );
    for (const rotation of [1e308, -1e308, Number.MAX_VALUE]) {
      const pieces = projectMeshStamp([f], { ...stamp, rotation });
      expect(pieces.length).toBeGreaterThan(0);
      expect(pieces).toEqual(
        projectMeshStamp([f], { ...stamp, rotation: rotation % 360 }),
      );
    }
  });

  it("keeps a flat rotated image undistorted and centered", () => {
    const f = face(
      "flat",
      ["a", "b", "c"],
      [p(-10, -10), p(10, -10), p(0, 10)],
    );
    const [piece] = projectMeshStamp([f], { ...stamp, rotation: 90, width: 4 });
    const center = map(piece.transform, 0.5, 0.5);
    expect(center.x).toBeCloseTo(0);
    expect(center.y).toBeCloseTo(0);
    expect(piece.transform[0]).toBeCloseTo(0);
    expect(piece.transform[1]).toBeCloseTo(4);
    expect(piece.transform[2]).toBeCloseTo(-2);
    expect(piece.clip).toHaveLength(4);
  });

  it("unfolds a ridge continuously with different slopes", () => {
    const faces = [
      face("left", ["a", "b", "c"], [p(-3, -3, -3), p(0, -3), p(0, 3)]),
      face("right", ["b", "d", "c"], [p(0, -3), p(3, -3, -6), p(0, 3)]),
    ];
    const pieces = projectMeshStamp(faces, { ...stamp, x: -0.2, width: 3 });
    expect(pieces.map((piece) => piece.faceId)).toEqual(["left", "right"]);
    expect(pieces[0].transform[0]).toBeCloseTo(3 / Math.sqrt(2));
    expect(pieces[1].transform[0]).toBeCloseTo(3 / Math.sqrt(5));
    // The same image coordinate on the ridge maps to the same CAD point.
    const u = 0.5 + (0.2 * Math.sqrt(2)) / 3;
    const left = map(pieces[0].transform, u, 0.5);
    const right = map(pieces[1].transform, u, 0.5);
    expect(left.x).toBeCloseTo(0);
    expect(right.x).toBeCloseTo(left.x);
    expect(right.y).toBeCloseTo(left.y);
  });

  it("keeps coplanar triangulation continuous and excludes disconnected faces", () => {
    const faces = [
      face("one", ["a", "b", "c"], [p(-2, -2), p(2, -2), p(2, 2)]),
      face("two", ["a", "c", "d"], [p(-2, -2), p(2, 2), p(-2, 2)]),
      face("island", ["e", "f", "g"], [p(-1, -1), p(1, -1), p(0, 1)]),
    ];
    const result = projectMeshStamp(faces, stamp);
    expect(result.map((piece) => piece.faceId)).toEqual(["one", "two"]);
    result[0].transform.forEach((value, i) => {
      expect(value).toBeCloseTo(result[1].transform[i]);
    });
  });

  it("joins partial 3D edges without joining point contacts or XY-only overlaps", () => {
    const faces = [
      face("left", ["a", "b", "c"], [p(3, 0), p(3, 4), p(1, 0)]),
      face("right", ["d", "e", "f"], [p(3, 0), p(5, 0), p(3, 2)]),
      face("point", ["g", "h", "i"], [p(3, 4), p(4, 5), p(2, 5)]),
      face("above", ["j", "k", "l"], [p(3, 0, 1), p(5, 0, 1), p(3, 2, 1)]),
    ];
    const pieces = projectMeshStamp(faces, {
      x: 2.9,
      y: 1,
      width: 4,
      height: 4,
      rotation: 0,
    });
    expect(pieces.map((piece) => piece.faceId)).toEqual(["left", "right"]);
    for (const y of [0, 1, 2]) {
      const image = { x: (3 - 2.9) / 4 + 0.5, y: (y - 1) / 4 + 0.5 };
      const a = map(pieces[0].transform, image.x, image.y);
      const b = map(pieces[1].transform, image.x, image.y);
      expect(a.x).toBeCloseTo(3);
      expect(a.y).toBeCloseTo(y);
      expect(b.x).toBeCloseTo(a.x);
      expect(b.y).toBeCloseTo(a.y);
    }
    const reverse = projectMeshStamp(faces.slice(0, 2), {
      x: 3.1,
      y: 1,
      width: 4,
      height: 4,
      rotation: 0,
    });
    expect(reverse.map((piece) => piece.faceId)).toEqual(["right", "left"]);
  });

  it("traverses a thin face to reach its neighbour", () => {
    const faces = [
      face("anchor", ["a", "b", "c"], [p(0, 0), p(1, 0), p(0, -1)]),
      face("thin", ["b", "a", "d"], [p(1, 0), p(0, 0), p(0.5, 1e-7)]),
      face("beyond", ["a", "e", "d"], [p(0, 0), p(0, 1), p(0.5, 1e-7)]),
    ];
    const pieces = projectMeshStamp(faces, {
      x: 0.25,
      y: -0.1,
      width: 2,
      height: 2,
      rotation: 0,
    });
    expect(pieces.map((piece) => piece.faceId)).toEqual([
      "anchor",
      "thin",
      "beyond",
    ]);
    for (const piece of pieces.slice(1)) {
      piece.transform.forEach((value, i) => {
        expect(value).toBeCloseTo(pieces[0].transform[i], 6);
      });
    }
  });

  it("uses the nearest face outside the mesh and excludes non-intersections and degenerates", () => {
    const f = face("near", ["a", "b", "c"], [p(0, 0), p(2, 0), p(0, 2)]);
    const bad = face("bad", ["x", "y", "z"], [p(0, 0), p(1, 0), p(2, 0)]);
    expect(
      projectMeshStamp([bad, f], { ...stamp, x: -0.25, y: 0.5 }),
    ).toHaveLength(1);
    expect(projectMeshStamp([f], { ...stamp, x: -10 })).toEqual([]);
    expect(projectMeshStamp([bad], stamp)).toEqual([]);
    expect(projectMeshStamp([f], { ...stamp, width: 0 })).toEqual([]);
    expect(projectMeshStamp([f], { ...stamp, x: NaN })).toEqual([]);
  });
});
