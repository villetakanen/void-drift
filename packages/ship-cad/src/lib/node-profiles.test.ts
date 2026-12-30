import { expect, it } from "vitest";
import { seedModel } from "./body";
import { nodeProfiles } from "./node-profiles";

it("measures a shared ridge once per section from each section's low points", () => {
  const model = seedModel();
  const [ridge, a, b, c, d, e] = model.nodes;
  ridge.z = 6;
  a.z = b.z = 2;
  c.z = 6;
  d.z = e.z = 5;
  model.faces = [
    { ...model.faces[0], nodes: [ridge.id, a.id, b.id] },
    { ...model.faces[1], nodes: [ridge.id, b.id, c.id] },
    { ...model.faces[2], nodes: [ridge.id, d.id, e.id] },
  ];
  model.panels = [{ faces: model.faces.slice(0, 2).map((face) => face.id) }];
  expect(nodeProfiles(model, ridge)).toMatchObject([
    { numbers: [1, 2], baseline: 2, base: [a, b], rise: 4 },
    { numbers: [3], baseline: 5, base: [d, e], rise: 1 },
  ]);
  ridge.z++;
  expect(nodeProfiles(model, ridge)[0].rise).toBe(5);
});
