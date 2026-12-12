import { describe, expect, it } from "vitest";
import { resolveFaces } from "../lib/model";
import { DEFAULT_LIGHT, type Model } from "../lib/model-schema";
import { hitSplitEdge } from "./split-edge-placement";

const model: Model = {
  light: DEFAULT_LIGHT,
  parts: [{ kind: "mesh", id: "m", name: "Mesh", colormap: "ship" }],
  nodes: [
    { id: "a", mesh: "m", x: 0, y: 0, z: 0, mirror: null },
    { id: "b", mesh: "m", x: 10, y: 0, z: 0, mirror: null },
    { id: "c", mesh: "m", x: 0, y: 10, z: 0, mirror: null },
    { id: "d", mesh: "m", x: 1, y: 1, z: 0, mirror: null },
    { id: "e", mesh: "m", x: 7, y: 1, z: 0, mirror: null },
    { id: "f", mesh: "m", x: 1, y: 7, z: 0, mirror: null },
  ],
  faces: [
    { id: "bottom", mesh: "m", nodes: ["a", "b", "c"] },
    { id: "top", mesh: "m", nodes: ["d", "e", "f"] },
  ],
  panels: [],
};

describe("split edge placement", () => {
  it("uses the supplied view-scaled tolerance at the segment", () => {
    const faces = resolveFaces({ ...model, faces: [model.faces[0]] });
    expect(hitSplitEdge(model, faces, { x: 5, y: -0.5 }, 0.6)?.edge).toEqual([
      "a",
      "b",
    ]);
    expect(hitSplitEdge(model, faces, { x: 5, y: -0.5 }, 0.4)).toBeNull();
  });
  it("uses the topmost face under the pointer even if a lower edge is nearer", () => {
    expect(
      hitSplitEdge(model, resolveFaces(model), { x: 1.1, y: 1.1 }, 2)?.edge,
    ).toEqual(["d", "e"]);
  });
  it("breaks equal distances in stored winding order", () => {
    const faces = resolveFaces({ ...model, faces: [model.faces[0]] });
    expect(hitSplitEdge(model, faces, { x: 0, y: 0 }, 1)?.edge).toEqual([
      "a",
      "b",
    ]);
  });
});
