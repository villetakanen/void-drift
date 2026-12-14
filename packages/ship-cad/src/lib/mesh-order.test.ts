import { describe, expect, it } from "vitest";
import { assessAddFace } from "./add-face";
import { seedModel } from "./body";
import { addMesh, canMove, moveMeshes } from "./mesh-order";
import { DEFAULT_LIGHT, type Model } from "./model-schema";
import { validateModel } from "./model-validity";

const ids = (model: Model) => model.parts.map((part) => part.id);
const cockpit = {
  kind: "cockpit",
  id: "cp",
  name: "Cockpit",
  cockpit: "aegis",
  x: 0,
  y: 0,
} as const;
const node = (mesh: string, name: string) => ({
  id: `${mesh}/${name}`,
  mesh,
  x: 0,
  y: 0,
  z: 0,
  mirror: null,
});
const make = (meshes: string[], withCockpit = true): Model => ({
  light: DEFAULT_LIGHT,
  parts: [
    ...meshes.map((id) => ({
      kind: "mesh" as const,
      id,
      name: id,
      colormap: "ship" as const,
    })),
    ...(withCockpit ? [cockpit] : []),
  ],
  nodes: meshes.map((m) => node(m, "n")),
  faces: meshes.map((m) => ({
    id: `${m}/f`,
    mesh: m,
    nodes: [`${m}/n`, `${m}/n`, `${m}/n`] as [string, string, string],
  })),
  panels: [],
});

describe("addMesh", () => {
  it("goes last with nothing selected", () => {
    const next = addMesh(make(["hull"]), [], "m");
    expect(ids(next)).toEqual(["hull", "cp", "m"]);
    expect(next.nodes.some((n) => n.mesh === "m")).toBe(false);
    expect(next.faces.some((f) => f.mesh === "m")).toBe(false);
  });
  it("goes after the latest selected part", () => {
    const model = make(["hull", "fin"]);
    expect(ids(addMesh(model, ["hull"], "m"))).toEqual([
      "hull",
      "m",
      "fin",
      "cp",
    ]);
    expect(ids(addMesh(model, ["fin", "hull"], "m"))).toEqual([
      "hull",
      "fin",
      "m",
      "cp",
    ]);
  });
  it("keeps node and face runs and stays valid", () => {
    const next = addMesh(make(["hull", "fin"]), ["hull"], "m");
    expect(next.nodes.map((n) => n.mesh)).toEqual(["hull", "fin"]);
    const seed = seedModel();
    const raised = moveMeshes(addMesh(seed, [], "m"), ["m"], "lower");
    expect(validateModel(raised).issues).toEqual([]);
    expect(raised.nodes).toEqual(seed.nodes);
  });
  it("refuses an identity in use", () => {
    expect(() => addMesh(make(["hull"]), [], "hull")).toThrow(RangeError);
    expect(() => addMesh(make(["hull"]), [], "hull/n")).toThrow(RangeError);
  });
});

describe("Add Face into a new mesh", () => {
  it("places its nodes and faces between the neighbouring runs", () => {
    const model = addMesh(make(["hull", "fin"]), ["hull"], "m");
    const points = [
      { kind: "position", x: 0, y: 0 },
      { kind: "position", x: 2, y: 0 },
      { kind: "position", x: 0, y: 2 },
    ] as const;
    const result = assessAddFace(model, "m", points, "t1");
    if (!result.ok) throw new Error(result.reason);
    const first = result.model.nodes.map((n) => n.mesh);
    expect(first[0]).toBe("hull");
    expect(first.at(-1)).toBe("fin");
    expect(first.slice(1, -1).every((mesh) => mesh === "m")).toBe(true);
    expect(result.model.faces.map((f) => f.mesh)).toEqual([
      "hull",
      "m",
      "m",
      "fin",
    ]);
  });
});

describe("moveMeshes", () => {
  it("raises one part past a cockpit and moves its runs", () => {
    const model = make(["hull", "fin"]);
    const next = moveMeshes(model, ["fin"], "raise");
    expect(ids(next)).toEqual(["hull", "cp", "fin"]);
    expect(next.nodes.map((n) => n.mesh)).toEqual(["hull", "fin"]);
    expect(canMove(next, ["fin"], "raise")).toBe(false);
    expect(canMove(next, ["fin"], "lower")).toBe(true);
  });
  it("moves a selection with a topmost element in steps", () => {
    const model = make(["hull", "fin", "plate"]);
    const once = moveMeshes(model, ["hull", "cp"], "raise");
    expect(ids(once)).toEqual(["fin", "hull", "plate", "cp"]);
    const twice = moveMeshes(once, ["hull", "cp"], "raise");
    expect(ids(twice)).toEqual(["fin", "plate", "hull", "cp"]);
    expect(canMove(twice, ["hull", "cp"], "raise")).toBe(false);
  });
  it("moves neighbours together", () => {
    const model = make(["hull", "fin", "plate"]);
    expect(ids(moveMeshes(model, ["hull", "fin"], "raise"))).toEqual([
      "plate",
      "hull",
      "fin",
      "cp",
    ]);
  });
  it("lowers to the bottom and reorders the runs", () => {
    const model = make(["hull", "fin"]);
    const next = moveMeshes(model, ["fin"], "lower");
    expect(ids(next)).toEqual(["fin", "hull", "cp"]);
    expect(next.nodes.map((n) => n.mesh)).toEqual(["fin", "hull"]);
    expect(next.faces.map((f) => f.mesh)).toEqual(["fin", "hull"]);
    expect(canMove(next, ["fin"], "lower")).toBe(false);
    expect(moveMeshes(next, ["fin"], "lower")).toBe(next);
  });
  it("is unavailable without a selection or with everything selected", () => {
    const model = make(["hull"]);
    expect(canMove(model, [], "raise")).toBe(false);
    expect(canMove(model, [], "lower")).toBe(false);
    expect(canMove(model, ["hull", "cp"], "raise")).toBe(false);
    expect(canMove(make(["hull"], false), ["hull"], "lower")).toBe(false);
  });
});
