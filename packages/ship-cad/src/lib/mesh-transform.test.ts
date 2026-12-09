import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import { moveMeshesY, scaleMeshesXY } from "./mesh-transform";
import { validateModel } from "./model-validity";
import { link } from "./panels";
import { listSplitEdges, previewSplitEdge } from "./split-edge";

const seed = seedModel();
const id = seed.parts[0].id;

describe("mesh transforms", () => {
  it("preserves a valid model and clamps outer and inner bounds", () => {
    const model = {
      ...seed,
      faces: [],
      panels: [],
      nodes: [
        { id: "a", mesh: id, x: 50, y: 0, z: 1, mirror: "b" },
        { id: "b", mesh: id, x: -50, y: 0, z: 1, mirror: "a" },
      ],
    };
    expect(validateModel(model).valid).toBe(true);
    const large = scaleMeshesXY(model, [id], 2);
    expect(validateModel(large).valid).toBe(true);
    expect(large.nodes.map((n) => n.x)).toEqual([64, -64]);
    const small = {
      ...model,
      nodes: model.nodes.map((n) => ({ ...n, x: Math.sign(n.x) * 0.3828125 })),
    };
    expect(validateModel(small).valid).toBe(true);
    const result = scaleMeshesXY(small, [id], 0.5);
    expect(validateModel(result).valid).toBe(true);
    expect(result.nodes.map((n) => n.x)).toEqual([0.25, -0.25]);
  });
  it("clamps one move offset", () => {
    const model = {
      ...seed,
      faces: [],
      panels: [],
      nodes: [
        { id: "a", mesh: id, x: 0, y: 63.875, z: 2, mirror: null },
        { id: "b", mesh: id, x: 0, y: 10, z: 1, mirror: null },
      ],
    };
    expect(validateModel(model).valid).toBe(true);
    const result = moveMeshesY(model, [id], 1);
    expect(validateModel(result).valid).toBe(true);
    expect(result.nodes.map((n) => n.y)).toEqual([64, 10.125]);
    expect(moveMeshesY(model, [], 2)).toBe(model);
  });
  it("keeps linked panels flat and valid", () => {
    const model = link(seed, [
      "body/face:nose:port-shoulder",
      "body/face:port-shoulder:port-wing-tip",
    ]).model;
    expect(model.panels.length).toBeGreaterThan(0);
    expect(validateModel(model).valid).toBe(true);
    const scaled = scaleMeshesXY(model, [id], 1.25);
    expect(scaled).not.toBe(model);
    expect(validateModel(scaled).valid).toBe(true);
    const moved = moveMeshesY(scaled, [id], 1);
    expect(moved).not.toBe(scaled);
    expect(validateModel(moved).valid).toBe(true);
  });
  it("keeps split edge locks valid", () => {
    const split = previewSplitEdge(
      seed,
      listSplitEdges(seed)[0],
      0.5,
      "split-test",
    );
    expect(split.ok).toBe(true);
    if (!split.ok) return;
    expect(validateModel(split.model).valid).toBe(true);
    const scaled = scaleMeshesXY(split.model, [id], 1.5);
    expect(scaled).not.toBe(split.model);
    expect(validateModel(scaled).valid).toBe(true);
    const moved = moveMeshesY(scaled, [id], 1);
    expect(validateModel(moved).valid).toBe(true);
  });
});
