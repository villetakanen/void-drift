import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import { addMesh, renamePart } from "./mesh-order";
import { modelSchema, newMeshName } from "./model-schema";

const unnamed = (model: ReturnType<typeof seedModel>) =>
  JSON.parse(
    JSON.stringify({
      ...model,
      parts: model.parts.map(({ name: _name, ...part }) => part),
    }),
  );

describe("default names", () => {
  it("names a new mesh with the smallest free Mesh N from 2", () => {
    expect(newMeshName(["Hull"])).toBe("Mesh 2");
    expect(newMeshName(["Hull", "Mesh 2", "Mesh 4"])).toBe("Mesh 3");
    expect(newMeshName(["Hull", "Mesh 2", "Mesh 3", "Mesh 4"])).toBe("Mesh 5");
  });
  it("names meshes added to the seed", () => {
    const one = addMesh(seedModel(), [], "a");
    const two = addMesh(one, [], "b");
    expect(two.parts.map((part) => part.name)).toEqual([
      "Hull",
      "Mesh 2",
      "Mesh 3",
    ]);
  });
});

describe("restore without names", () => {
  it("names the first mesh Hull, others by default and cockpits by manufacturer", () => {
    const seed = seedModel();
    const saved = unnamed(seed);
    saved.parts.push(
      { kind: "mesh", id: "fin" },
      { kind: "mesh", id: "plate", name: "Mesh 2" },
      { kind: "mesh", id: "tail" },
      { kind: "cockpit", id: "c1", cockpit: "lhi", x: 0, y: 0 },
      { kind: "cockpit", id: "c2", cockpit: "aegis", x: 0, y: 0 },
      { kind: "cockpit", id: "c3", cockpit: "daehan", x: 0, y: 0 },
    );
    const model = modelSchema.parse(saved);
    expect(model.parts.map((part) => [part.id, part.name])).toEqual([
      ["body", "Hull"],
      ["fin", "Mesh 3"],
      ["plate", "Mesh 2"],
      ["tail", "Mesh 4"],
      ["c1", "LHI cockpit"],
      ["c2", "Advance visor Mk.1"],
      ["c3", "Daehan cockpit"],
    ]);
    expect(model.nodes).toEqual(seed.nodes);
  });
  it("rejects a present name that breaks the rule", () => {
    for (const name of ["", "x".repeat(33), " Hull", "Hull "]) {
      const saved = unnamed(seedModel());
      saved.parts[0].name = name;
      expect(modelSchema.safeParse(saved).success).toBe(false);
    }
  });
});

describe("renamePart", () => {
  const model = addMesh(seedModel(), [], "a");
  it("trims and keeps the order, identity and other parts", () => {
    const next = renamePart(model, "a", "  Port fin ");
    expect(next.parts.map((p) => [p.id, p.name])).toEqual([
      ["body", "Hull"],
      ["a", "Port fin"],
    ]);
  });
  it("keeps the name for blank text and cuts to 32 characters", () => {
    expect(renamePart(model, "a", "   ")).toBe(model);
    const long = renamePart(model, "a", "y".repeat(40));
    expect(long.parts[1].name).toBe("y".repeat(32));
  });
  it("allows repeated names", () => {
    const next = renamePart(model, "a", "Hull");
    expect(next.parts.map((p) => p.name)).toEqual(["Hull", "Hull"]);
  });
});
