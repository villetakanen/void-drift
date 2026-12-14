import { describe, expect, it } from "vitest";
import { assessAddFace } from "./add-face";
import { seedModel } from "./body";
import { lightVector, resolveFaces, shadeOf } from "./model";
import { DEFAULT_LIGHT, type Vertex } from "./model-schema";
import { setNodeAxis } from "./node-position";

describe("authored light", () => {
  it("uses the exact default and keeps overhead independent of bearing", () => {
    expect(lightVector(DEFAULT_LIGHT)).toEqual({
      x: -2 / 3,
      y: -1 / 3,
      z: 2 / 3,
    });
    for (const direction of [0, 81.535, 270]) {
      expect(lightVector({ direction, elevation: 90 })).toEqual({
        x: 0,
        y: 0,
        z: 1,
      });
    }
  });

  it("rounds a half step upward and clamps steep slopes", () => {
    // The cross product is (x, 0, z). Both half-step normals have unit length.
    const facet = (x: number, z: number, light: Vertex) =>
      shadeOf(
        [
          { x: 0, y: 0, z: 0 },
          { x: z, y: 0, z: -x },
          { x: 0, y: 1, z: 0 },
        ],
        light,
      ).shade;
    const east = lightVector({ direction: 90, elevation: 0 });
    expect(facet(0.5, Math.sqrt(0.75), east)).toBe(3);
    expect(facet(-0.5, Math.sqrt(0.75), east)).toBe(8);
    expect(facet(1, 0.001, east)).toBe(0);
    expect(
      facet(-1, 0.001, lightVector({ direction: 90, elevation: 45 })),
    ).toBe(10);
  });

  it("keeps every level deck at step five regardless of height or light", () => {
    const seed = seedModel();
    for (const z of [-12, 0, 8.125]) {
      const nodes = seed.nodes.map((node) => ({ ...node, z }));
      for (const light of [
        DEFAULT_LIGHT,
        { direction: 260, elevation: 0 },
        { direction: 90, elevation: 90 },
      ]) {
        expect(
          resolveFaces({ ...seed, nodes, light }).every(
            (face) => face.shade === 5,
          ),
        ).toBe(true);
      }
    }
  });

  it("shades edited and newly added ridge faces under the active light", () => {
    const seed = seedModel();
    const ridge = setNodeAxis(
      { ...seed, light: { direction: 90, elevation: 0 } },
      ["body/spine"],
      "z",
      12,
    );
    const pair = (direction: number) => {
      const faces = resolveFaces({
        ...ridge,
        light: { direction, elevation: 0 },
      });
      return [faces[0].shade, faces[faces.length - 1].shade];
    };
    expect(pair(90)).toEqual([8, 2]);
    expect(pair(270)).toEqual([2, 8]);

    // Rebuild the port and starboard bow slopes using their existing ridge nodes.
    const result = assessAddFace(
      { ...ridge, faces: ridge.faces.slice(1, -1) },
      "body",
      [
        { kind: "node", id: "body/spine" },
        { kind: "node", id: "body/port-shoulder" },
        { kind: "node", id: "body/nose" },
      ],
      "ridge",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const made = resolveFaces(result.model).filter((face) =>
      result.faces.includes(face.id),
    );
    expect(made.map((face) => face.shade)).toEqual([8, 2]);
  });
});
