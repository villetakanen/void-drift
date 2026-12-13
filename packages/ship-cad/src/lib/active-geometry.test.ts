import { expect, it } from "vitest";
import { activeGeometry } from "./active-geometry";
import { seedModel } from "./body";
import { resolveFaces } from "./model";
import { hitTestElement, listElements } from "./selection-model";

it("selects only the active mesh even under overlapping artwork", () => {
  const hull = seedModel();
  const fin = seedModel(undefined, "fin");
  const renamed = (id: string) => `fin-${id}`;
  const model = {
    ...hull,
    parts: [
      ...fin.parts,
      ...hull.parts,
      {
        kind: "cockpit" as const,
        id: "cockpit",
        name: "Cockpit",
        cockpit: "aegis" as const,
        x: 0,
        y: 0,
      },
    ],
    nodes: [
      ...fin.nodes.map((node) => ({
        ...node,
        id: renamed(node.id),
        mirror: node.mirror ? renamed(node.mirror) : null,
      })),
      ...hull.nodes,
    ],
    faces: [
      ...fin.faces.map((face) => ({
        ...face,
        id: `fin-${face.id}`,
        nodes: face.nodes.map((id) => renamed(id)) as [string, string, string],
      })),
      ...hull.faces,
    ],
    panels: [],
  };
  const geometry = activeGeometry(model, "fin");
  const resolved = resolveFaces(model).filter((face) => face.mesh === "fin");
  const node = geometry.nodes[0];
  expect(hitTestElement(geometry, node, "node", 0.1, resolved)?.id).toBe(
    node.id,
  );
  const face = resolved[0];
  const point = {
    x: face.vertices.reduce((sum, v) => sum + v.x, 0) / 3,
    y: face.vertices.reduce((sum, v) => sum + v.y, 0) / 3,
  };
  expect(hitTestElement(geometry, point, "surface", 1, resolved)?.id).toMatch(
    /^fin-/,
  );
  expect(listElements(geometry, "node")).toHaveLength(fin.nodes.length);
  expect(activeGeometry(model, "cockpit")).toEqual({
    ...model,
    parts: [],
    nodes: [],
    faces: [],
    panels: [],
  });
  expect(activeGeometry(model, null).faces).toEqual([]);
});

it("offers no mesh editing targets while a circle is active", () => {
  const hull = seedModel();
  const circle = {
    kind: "circle",
    id: "disc",
    name: "Disc",
    x: 0,
    y: 0,
    radius: 4,
    appearance: "raised",
    colormap: "weapon",
  } as const;
  const model = { ...hull, parts: [...hull.parts, circle] };
  expect(activeGeometry(model, circle.id)).toEqual(activeGeometry(model, null));
});
