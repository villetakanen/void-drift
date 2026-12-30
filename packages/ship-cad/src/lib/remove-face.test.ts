import { describe, expect, it } from "vitest";
import { assessAddFace } from "./add-face";
import { bodyBounds, seedModel } from "./body";
import { faceTwin, fillGroups, meshOutlines, resolveFaces } from "./model";
import { DEFAULT_LIGHT, modelSchema } from "./model-schema";
import { validateModel } from "./model-validity";
import { link } from "./panels";
import { removeFace } from "./remove-face";
import { hitTestElement } from "./selection-model";
import { splitEdge } from "./split-edge";

const seed = seedModel();
const nose = "body/face:nose:port-shoulder";
const tip = "body/face:port-shoulder:port-wing-tip";

describe("remove face", () => {
  it("releases a surviving node whose anchor was removed without moving it", () => {
    const split = splitEdge(
      seed,
      ["body/nose", "body/port-shoulder"],
      0.5,
      "cut",
    );
    if (!split.ok) throw new Error("Split refused");
    const locked = split.model.nodes.find((n) => n.id === "body/cut/1");
    if (!locked?.edgeLock) throw new Error("Missing lock");
    const added = assessAddFace(
      split.model,
      "body",
      [
        { kind: "node", id: locked.id },
        { kind: "node", id: locked.edgeLock.start },
        { kind: "position", x: -12, y: -20 },
      ],
      "extension",
    );
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const result = removeFace(
      added.model,
      split.model.panels.find((p) =>
        p.faces.some((f) =>
          split.model.faces
            .find((face) => face.id === f)
            ?.nodes.includes(locked.id),
        ),
      )?.faces[0] ?? "",
    );
    const survivor = result.nodes.find((n) => n.id === locked.id);
    expect(result.nodes.some((n) => n.id === locked.edgeLock?.end)).toBe(false);
    expect(survivor).toBeDefined();
    expect(survivor?.edgeLock).toBeUndefined();
    expect(survivor).toMatchObject({ x: locked.x, y: locked.y, z: locked.z });
    expect(validateModel(result).valid).toBe(true);
  });
  it("removes twins and dissolves their panels without moving nodes or other parts", () => {
    const model = seedModel();
    for (const face of model.faces)
      if (face.id === nose) face.shadeAdjustment = -1;
    const start = link(model, [nose, tip]).model;
    const removed = new Set([
      nose,
      tip,
      faceTwin(start, nose),
      faceTwin(start, tip),
    ]);
    const result = removeFace(start, nose);
    expect(result.faces.map((face) => face.id)).toEqual(
      start.faces
        .filter((face) => !removed.has(face.id))
        .map((face) => face.id),
    );
    expect(result.panels).toEqual([]);
    expect(result.faces.every((face) => !face.shadeAdjustment)).toBe(true);
    expect(result.nodes.map((node) => node.id)).toEqual(
      start.nodes
        .filter((node) =>
          result.faces.some((face) => face.nodes.includes(node.id)),
        )
        .map((node) => node.id),
    );
    for (const node of result.nodes) expect(start.nodes).toContain(node);
    expect(result.parts).toBe(start.parts);
    expect(modelSchema.safeParse(result).success).toBe(true);
  });
  it("deletes a self twin once, or a face with no twin alone", () => {
    const paired = seed.faces.find(
      (face) => faceTwin(seed, face.id) !== face.id,
    );
    if (!paired) throw new Error("Expected a paired face");
    const missing = {
      ...seed,
      faces: seed.faces.filter((face) => face.id !== faceTwin(seed, paired.id)),
    };
    expect(removeFace(missing, paired.id).faces.length).toBe(
      missing.faces.length - 1,
    );
    const nodes = seed.nodes;
    const centre = nodes.find((node) => node.mirror === null);
    const side = nodes.find((node) => node.mirror !== null);
    if (!centre || !side?.mirror) throw new Error("Expected mirrored nodes");
    const self = {
      ...seed,
      faces: [
        {
          id: "self",
          mesh: side.mesh,
          nodes: [centre.id, side.id, side.mirror] as [string, string, string],
        },
      ],
      panels: [],
    };
    const result = removeFace(self, "self");
    expect(result.faces).toEqual([]);
    expect(result.nodes).toEqual(
      nodes.filter(
        (node) => ![centre.id, side.id, side.mirror].includes(node.id),
      ),
    );
    expect(meshOutlines(result, side.mesh)).toEqual([]);
    expect(hitTestElement(result, { x: 0, y: 0 }, "mesh", 1)).toBeNull();
    expect(removeFace(result, "absent")).toBe(result);
  });
  it("retains the mesh and cockpit but prunes nodes after the last face", () => {
    const nodes = [
      { id: "c", mesh: "m", x: 0, y: -2, z: 0, mirror: null },
      { id: "l", mesh: "m", x: -2, y: 0, z: 0, mirror: "r" },
      { id: "r", mesh: "m", x: 2, y: 0, z: 0, mirror: "l" },
    ];
    const model = {
      light: DEFAULT_LIGHT,
      parts: [
        {
          kind: "mesh" as const,
          id: "m",
          name: "Mesh",
          colormap: "ship" as const,
        },
        {
          kind: "cockpit" as const,
          id: "cockpit",
          name: "Cockpit",
          cockpit: "aegis" as const,
          x: 0,
          y: 0,
        },
      ],
      nodes,
      faces: [
        {
          id: "f",
          mesh: "m",
          nodes: ["c", "r", "l"] as [string, string, string],
        },
      ],
      panels: [],
    };
    expect(validateModel(model).valid).toBe(true);
    const result = removeFace(model, "f");
    expect(validateModel(result).valid).toBe(true);
    expect(result.parts).toBe(model.parts);
    expect(result.nodes).toEqual([]);
    expect(meshOutlines(result, "m")).toEqual([]);
    expect(fillGroups(result, resolveFaces(result))).toEqual([]);
    expect(hitTestElement(result, { x: 0, y: 0 }, "mesh", 1)).toEqual({
      kind: "mesh",
      id: "cockpit",
    });
  });
  it("keeps pre-loose twins and pairs with only one qualifying member", () => {
    const node = (id: string, x: number, y: number, mirror: string | null) => ({
      id,
      mesh: "m",
      x,
      y,
      z: 0,
      mirror,
    });
    const nodes = [
      node("c", 0, -2, null),
      node("a", -2, 0, "A"),
      node("A", 2, 0, "a"),
      node("b", -2, 2, "B"),
      node("B", 2, 2, "b"),
      node("d", 0, 4, null),
      node("e", 0, 6, null),
      node("loose", 0, 8, null),
    ];
    const model = {
      light: DEFAULT_LIGHT,
      parts: [
        {
          kind: "mesh" as const,
          id: "m",
          name: "Mesh",
          colormap: "ship" as const,
        },
      ],
      nodes,
      faces: [
        {
          id: "cut",
          mesh: "m",
          nodes: ["c", "b", "a"] as [string, string, string],
        },
        {
          id: "keep",
          mesh: "m",
          nodes: ["B", "e", "d"] as [string, string, string],
        },
      ],
      panels: [],
    };
    expect(validateModel(model).valid).toBe(true);
    const result = removeFace(model, "cut");
    expect(result.nodes).toEqual(nodes.slice(1));
    expect(result.nodes.every((n, i) => n === nodes[i + 1])).toBe(true);
    expect(result.faces).toEqual([model.faces[1]]);
    expect(validateModel(result).valid).toBe(true);
  });
  it("derives a hole and bounds from surviving faces, not retained nodes", () => {
    const xs = [-4, -2, 2, 4];
    const ys = [-4, -2, 2, 4];
    const nodes = ys.flatMap((y, j) =>
      xs.map((x, i) => ({
        id: `${j}:${i}`,
        mesh: "m",
        x,
        y,
        z: 0,
        mirror: `${j}:${3 - i}`,
      })),
    );
    const faces = ys.slice(1).flatMap((_, j) =>
      xs.slice(1).flatMap((_, i) => [
        {
          id: `${j}:${i}:a`,
          mesh: "m",
          nodes: [`${j}:${i}`, `${j}:${i + 1}`, `${j + 1}:${i + 1}`] as [
            string,
            string,
            string,
          ],
        },
        {
          id: `${j}:${i}:b`,
          mesh: "m",
          nodes: [`${j}:${i}`, `${j + 1}:${i + 1}`, `${j + 1}:${i}`] as [
            string,
            string,
            string,
          ],
        },
      ]),
    );
    nodes.push(
      { id: "unused-l", mesh: "m", x: -28, y: 0, z: 0, mirror: "unused-r" },
      { id: "unused-r", mesh: "m", x: 28, y: 0, z: 0, mirror: "unused-l" },
    );
    const model = {
      light: DEFAULT_LIGHT,
      parts: [
        {
          kind: "mesh" as const,
          id: "m",
          name: "Mesh",
          colormap: "ship" as const,
        },
      ],
      nodes,
      faces,
      panels: [],
    };
    expect(validateModel(model).valid).toBe(true);
    const result = removeFace(removeFace(model, "1:1:a"), "1:1:b");
    expect(validateModel(result).valid).toBe(true);
    const loops = meshOutlines(result, "m");
    expect(loops).toHaveLength(2);
    const area = (loop: (typeof loops)[number]) =>
      loop.reduce((sum, p, i) => {
        const next = loop[(i + 1) % loop.length];
        return sum + p.x * next.y - next.x * p.y;
      }, 0);
    expect(area(loops[0]) * area(loops[1])).toBeLessThan(0);
    expect(bodyBounds(loops.flat())).toMatchObject({
      minX: -4,
      maxX: 4,
      minY: -4,
      maxY: 4,
    });
    expect(fillGroups(result, resolveFaces(result)).flat()).toHaveLength(16);
    expect(hitTestElement(result, { x: 0, y: 0 }, "mesh", 1)).toBeNull();
    const empty = { ...result, faces: [] };
    expect(meshOutlines(empty, "m")).toEqual([]);
  });
  it("removes a self-twin panel as one footprint", () => {
    const node = (id: string, x: number, y: number, mirror: string | null) => ({
      id,
      mesh: "m",
      x,
      y,
      z: 0,
      mirror,
    });
    const face = (id: string, a: string, b: string, c: string) => ({
      id,
      mesh: "m",
      nodes: [a, b, c] as [string, string, string],
    });
    const withPanel = {
      light: DEFAULT_LIGHT,
      parts: [
        {
          kind: "mesh" as const,
          id: "m",
          name: "Mesh",
          colormap: "ship" as const,
        },
      ],
      nodes: [
        node("c", 0, -6, null),
        node("l", -2, -4, "r"),
        node("r", 2, -4, "l"),
        ...[0, 4].flatMap((y, i) => [
          node(`c${i}`, 0, y, null),
          node(`l${i}`, -2, y + 2, `r${i}`),
          node(`r${i}`, 2, y + 2, `l${i}`),
          node(`d${i}`, 0, y + 2, null),
        ]),
      ],
      faces: [
        face("self", "c", "r", "l"),
        ...[0, 1].flatMap((i) => [
          face(`left${i}`, `c${i}`, `d${i}`, `l${i}`),
          face(`right${i}`, `c${i}`, `r${i}`, `d${i}`),
        ]),
      ],
      panels: [{ faces: ["self", "left0", "right0", "left1", "right1"] }],
    };
    expect(validateModel(withPanel)).toEqual({ valid: true, issues: [] });
    const result = removeFace(withPanel, "self");
    expect(validateModel(result)).toEqual({ valid: true, issues: [] });
    expect(result.panels).toEqual([]);
    expect(result.faces).toEqual([]);
    expect(result.nodes).toEqual([]);
  });
});
