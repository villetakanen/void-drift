import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { seedModel as newSeedModel } from "./body";
import { setCircleAxis } from "./circle";
import { addCockpit, setCockpitType } from "./cockpit";
import { addMesh, deleteLayer, moveMeshes, renamePart } from "./mesh-order";
import { updateMeshStamp } from "./mesh-stamps";
import { lightVector, resolveFaces } from "./model";
import { DEFAULT_LIGHT, type Model, modelSchema } from "./model-schema";
import { setNodeSlide } from "./node-position";
import { movePlacedLayer } from "./placed-layer";
import {
  convertUnversionedModel,
  decodeModel,
  hasOpaqueLayers,
  migrateLegacyModel,
  migrateModelV1_0,
  migrateModelV2,
  migrateModelV2_0,
  serializeModel,
} from "./saved-model";
import { splitEdge } from "./split-edge";
import { TINY_PNG } from "./test-png";

const seedModel: typeof newSeedModel = (...args) => ({
  ...newSeedModel(...args),
  version: "2.0.0",
  light: { ...DEFAULT_LIGHT },
});

it("stores new response settings and migrates older light without changing it", () => {
  const fresh = newSeedModel();
  expect(fresh.light).toMatchObject({ response: "balanced", contrast: 100 });
  expect(JSON.parse(serializeModel(fresh) ?? "").version).toBe("2.1.0");
  const old = seedModel();
  const upgraded = JSON.parse(migrateModelV2_0(JSON.stringify(old)) ?? "");
  expect(upgraded).toEqual({ ...old, version: "2.1.0" });
  expect(
    decodeModel(
      JSON.stringify({ ...old, light: { ...old.light, contrast: 55 } }),
    ).kind,
  ).toBe("invalid");
  expect(
    JSON.parse(
      serializeModel({
        ...old,
        light: { ...old.light, response: "balanced" },
      }) ?? "",
    ).version,
  ).toBe("2.1.0");
});

describe("model file codec", () => {
  it("raises the source version only when stabilizer pairs are present", () => {
    const pair = { x: 1, y: 2, aim: 90, side: 1 as const };
    for (const version of ["1.0.0", "1.0.10", "1.1.0", "1.10.3"]) {
      const source = { ...seedModel(), version };
      for (const stabilizers of [undefined, []]) {
        const saved = JSON.parse(
          serializeModel({ ...source, stabilizers }) ?? "",
        );
        expect(saved.version).toBe(version);
      }
      const saved = JSON.parse(
        serializeModel({ ...source, stabilizers: [pair] }) ?? "",
      );
      expect(saved.version).toBe(
        version === "1.0.0" || version === "1.0.10" ? "1.1.0" : version,
      );
      const reopened = decodeModel(JSON.stringify(saved));
      expect(reopened.kind).toBe("valid");
      if (reopened.kind !== "valid") throw Error(reopened.kind);
      expect(reopened.model.stabilizers).toEqual([
        { ...pair, x: 0.65, y: 1.3 },
      ]);
      expect(
        JSON.parse(serializeModel({ ...reopened.model, stabilizers: [] }) ?? "")
          .version,
      ).toBe("2.0.0");
    }
  });

  it("preserves stabilizer pairs through artwork edits and saves", () => {
    const seed = seedModel();
    const old = decodeModel(JSON.stringify(seed));
    expect(old.kind).toBe("valid");
    if (old.kind !== "valid") throw Error(old.kind);
    expect(old.model.stabilizers ?? []).toEqual([]);

    const pairs = [
      {
        x: 4.25,
        y: -10,
        aim: 90,
        side: 1 as const,
        extension: { future: true },
      },
      { x: 0, y: 10, aim: -45, side: -1 as const },
    ];
    const model = { ...old.model, stabilizers: pairs };
    const edited = renamePart(model, model.parts[0].id, "Edited hull");
    const reopened = decodeModel(serializeModel(edited) ?? "");
    expect(reopened.kind).toBe("valid");
    if (reopened.kind !== "valid") throw Error(reopened.kind);
    expect(reopened.model.stabilizers).toEqual(pairs);
    const removed = {
      ...reopened.model,
      stabilizers: reopened.model.stabilizers?.slice(0, 1),
    };
    expect(decodeModel(serializeModel(removed) ?? "")).toEqual({
      kind: "valid",
      model: removed,
    });
  });

  it("rejects malformed stabilizer pairs", () => {
    const pair = { x: 1, y: 2, aim: 90, side: 1 };
    for (const invalid of [
      { ...pair, x: -1 },
      { ...pair, x: Infinity },
      { ...pair, y: NaN },
      { ...pair, aim: Infinity },
      { ...pair, side: 0 },
      { ...pair, side: "1" },
      { x: 1, y: 2, side: 1 },
    ]) {
      expect(
        modelSchema.safeParse({ ...seedModel(), stabilizers: [invalid] })
          .success,
      ).toBe(false);
    }
    expect(
      decodeModel(
        JSON.stringify({ ...seedModel(), stabilizers: [{ ...pair, x: -1 }] }),
      ),
    ).toEqual({ kind: "invalid" });
  });

  it("round-trips model facts at the current writer version", () => {
    const model = seedModel();
    const json = serializeModel(model);
    expect(json).not.toBeNull();
    expect(JSON.parse(json ?? "").version).toBe("2.0.0");
    expect(decodeModel(json ?? "")).toEqual({ kind: "valid", model });
  });

  it("classifies before applying the supported schema", () => {
    for (const json of [
      "{",
      "null",
      "[]",
      "{}",
      '{"version":"0"}',
      '{"version":0}',
    ])
      expect(decodeModel(json)).toEqual({ kind: "invalid" });
    expect(decodeModel('{"version":1,"parts":"nonsense"}')).toEqual({
      kind: "unsupported",
    });
    const model = seedModel();
    expect(
      decodeModel(
        JSON.stringify({
          ...model,
          version: 0,
          faces: [{ id: "bad", mesh: "missing", nodes: ["a", "b", "c"] }],
        }),
      ),
    ).toEqual({ kind: "invalid" });
  });

  it("reserves opaque identities and keeps their slots across known layer edits", () => {
    const seed = addCockpit(seedModel(), [], "visor");
    const [hull, visor] = seed.parts;
    const future = {
      kind: "future",
      id: "hidden",
      cockpit: "aegis",
      data: [null, { values: [false, 42] }],
    };
    const last = { ...future, id: "last" };
    const result = decodeModel(
      JSON.stringify({
        ...seed,
        version: "2.5.2",
        parts: [hull, future, visor, last],
      }),
    );
    if (result.kind !== "valid") throw Error(result.kind);
    const { model } = result;
    expect(hasOpaqueLayers(seed)).toBe(false);
    expect(hasOpaqueLayers(model)).toBe(true);
    expect(model.parts).toEqual(seed.parts);
    expect(() => addMesh(model, [], future.id)).toThrow(RangeError);
    expect(() => addCockpit(model, [], last.id)).toThrow(RangeError);
    const raised = moveMeshes(model, [hull.id], "raise");
    const saved = serializeModel(raised) ?? "";
    expect(JSON.parse(saved)).toMatchObject({
      version: "2.5.2",
      parts: [visor, future, hull, last],
    });
    expect(decodeModel(saved)).toEqual({ kind: "valid", model: raised });
    const removed = deleteLayer(raised, visor.id);
    const added = addMesh(removed, [hull.id], "new");
    expect(JSON.parse(serializeModel(added) ?? "").parts).toEqual([
      future,
      hull,
      added.parts[1],
      last,
    ]);
    const empty = deleteLayer(removed, hull.id);
    expect(empty.parts).toEqual([]);
    expect(JSON.parse(serializeModel(empty) ?? "").parts).toEqual([
      future,
      last,
    ]);
  });

  it("rejects malformed layers and collisions alongside opaque records", () => {
    const seed = seedModel();
    const future = { kind: "future", id: "hidden" };
    for (const layer of [
      null,
      { id: "missing" },
      { kind: "", id: "empty" },
      { kind: 1, id: "number" },
      { kind: "future" },
      { kind: "future", id: "" },
      { kind: "future", id: 1 },
      future,
      { ...future, id: seed.parts[0].id },
      { ...future, id: seed.nodes[0].id },
      { ...future, id: seed.faces[0].id },
      { kind: "cockpit", id: "bad" },
      { kind: "mesh", id: "bad", colormap: false },
    ]) {
      const parts = [...seed.parts, future, layer];
      expect(decodeModel(JSON.stringify({ ...seed, parts })).kind).toBe(
        "invalid",
      );
    }
    const parts = [future];
    expect(decodeModel(JSON.stringify({ ...seed, parts })).kind).toBe(
      "invalid",
    );
  });

  it("normalizes defaults in canonical and legacy inputs without snapping coordinates", () => {
    const { version: _version, light: _light, ...seed } = seedModel();
    const input = {
      ...seed,
      nodes: seed.nodes.map((node) =>
        node.id === "body/spine" ? { ...node, z: 3.12 } : node,
      ),
      parts: [
        { kind: "mesh", id: seed.parts[0].id },
        {
          kind: "cockpit",
          id: "cockpit",
          cockpit: "aegis-advance-mk2",
          x: 100.12,
          y: -9.13,
        },
        { kind: "mesh", id: "empty", name: "Mesh 2" },
        { kind: "mesh", id: "empty2" },
      ],
    };
    const converted = convertUnversionedModel(JSON.stringify(input));
    expect(converted).not.toBeNull();
    const result = decodeModel(converted ?? "");
    expect(result.kind).toBe("valid");
    if (result.kind !== "valid") return;
    expect(result.model.nodes).toEqual(
      input.nodes.map((node) => ({
        ...node,
        x: node.x * 0.65,
        y: node.y * 0.65,
        z: node.z * 0.65,
      })),
    );
    expect(lightVector(result.model.light)).toEqual({
      x: -2 / 3,
      y: -1 / 3,
      z: 2 / 3,
    });
    expect(result.model.version).toBe("2.0.0");
    for (const legacy of [input, { ...input, version: 0 }]) {
      const migrated = migrateLegacyModel(JSON.stringify(legacy));
      expect(decodeModel(migrated ?? "")).toEqual(result);
    }
    expect(result.model.parts).toMatchObject([
      { name: "Hull", colormap: "ship" },
      { name: "Aegis/Advance Mk.2", x: 100.12 * 0.65, y: -9.13 * 0.65 },
      { name: "Mesh 2" },
      { name: "Mesh 3" },
    ]);
    expect(decodeModel(JSON.stringify({ ...input, version: 0 }))).toEqual(
      result,
    );
    for (const version of [0, 1, null, "0"])
      expect(
        convertUnversionedModel(JSON.stringify({ ...input, version })),
      ).toBeNull();
    expect(convertUnversionedModel('{"parts":[]}')).toBeNull();
  });

  it("rejects malformed versions before reading known fields", () => {
    for (const version of [
      "",
      "1.0",
      "01.0.0",
      "1.02.0",
      "1.0.01",
      "-1.0.0",
      "1.0.0-beta",
      "1.0.0\n",
      true,
      null,
      [],
      {},
    ]) {
      expect(decodeModel(JSON.stringify({ ...seedModel(), version }))).toEqual({
        kind: "invalid",
      });
    }
    expect(decodeModel('{"version":1e999}')).toEqual({ kind: "invalid" });
    for (const version of [-1, 0.125, 99, "0.0.0", "19.25.0"]) {
      expect(
        decodeModel(JSON.stringify({ version, parts: false, light: [] })),
      ).toEqual({ kind: "unsupported" });
    }
  });

  it("requires both precise finite angles for every major 1 document", () => {
    const { light: _light, ...rest } = seedModel();
    for (const light of [
      undefined,
      null,
      {},
      { direction: 0 },
      { elevation: 90 },
      { direction: -1, elevation: 0 },
      { direction: 360, elevation: 1 },
      { direction: 0, elevation: -1 },
      { direction: 0, elevation: 90.01 },
      { direction: "0", elevation: 0 },
    ]) {
      expect(
        decodeModel(JSON.stringify({ ...rest, version: "1.24.0", light })),
      ).toEqual({ kind: "invalid" });
    }
    for (const light of [
      { direction: 0, elevation: 0 },
      { direction: 359.999999, elevation: 90 },
      { direction: 0.125, elevation: 18.625 },
    ]) {
      const model = { ...rest, light };
      expect(decodeModel(serializeModel(model) ?? "")).toEqual({
        kind: "valid",
        model,
      });
    }
  });

  it("rejects invalid names, colormaps and model references in both legacy formats", () => {
    const { light: _light, version: _version, ...seed } = seedModel();
    for (const defect of [
      { parts: [{ ...seed.parts[0], name: " " }] },
      { parts: [{ ...seed.parts[0], colormap: "other" }] },
      { nodes: [] },
    ]) {
      const unversioned = { ...seed, ...defect };
      const legacy = JSON.stringify({ ...unversioned, version: 0 });
      expect(decodeModel(legacy)).toEqual({ kind: "invalid" });
      expect(migrateLegacyModel(legacy)).toBeNull();
      expect(migrateLegacyModel(JSON.stringify(unversioned))).toBeNull();
      expect(convertUnversionedModel(JSON.stringify(unversioned))).toBeNull();
    }
  });

  it("only raises the source version when a feature requires it", () => {
    for (const [source, introduced, expected] of [
      ["1.9.14", "1.10.3", "1.10.3"],
      ["1.10.3", "1.9.14", "1.10.3"],
      ["1.10.9", "1.10.10", "1.10.10"],
      ["1.9007199254740993.0", "1.9007199254740992.99", "1.9007199254740993.0"],
    ]) {
      const model = { ...seedModel(), version: source };
      expect(JSON.parse(serializeModel(model) ?? "").version).toBe(source);
      expect(JSON.parse(serializeModel(model, introduced) ?? "").version).toBe(
        expected,
      );
    }
  });

  it("carries unfamiliar JSON on surviving owners through reconstruction and deletes it with replaced owners", () => {
    const split = splitEdge(
      seedModel(),
      ["body/nose", "body/spine"],
      0.5,
      "first",
    );
    if (!split.ok) throw Error(split.reason);
    const locked = split.model.nodes.find((node) => node.edgeLock);
    if (!locked) throw Error("Missing locked node");
    const extra = JSON.parse(
      '{"nested":[{"__proto__":["p",null]},[3,1,2],false]}',
    );
    const initial = {
      ...split.model,
      version: "2.2.3",
      extra,
      light: { ...DEFAULT_LIGHT, extra },
      parts: [
        {
          ...split.model.parts[0],
          extra,
          stamps: [
            {
              id: "mark",
              name: "Mark",
              dataUrl: TINY_PNG,
              x: 0,
              y: 0,
              width: 3,
              height: 4,
              rotation: 0,
              extra,
            },
          ],
        },
        {
          kind: "cockpit",
          id: "visor",
          name: "Visor",
          cockpit: "aegis",
          x: 0,
          y: 0,
          extra,
        },
        { kind: "mesh", id: "old", name: "Old", extra },
      ],
      nodes: split.model.nodes.map((node) => ({
        ...node,
        extra,
        ...(node.edgeLock && { edgeLock: { ...node.edgeLock, extra } }),
      })),
      panels: split.model.panels.map((panel) => ({ ...panel, extra })),
      faces: split.model.faces.map((face) => ({ ...face, extra })),
    };
    const decoded = decodeModel(JSON.stringify(initial));
    if (decoded.kind !== "valid") throw Error(decoded.kind);
    let model: Model = setNodeSlide(decoded.model, [locked.id], 0.3);
    model = updateMeshStamp(model, "body", "mark", { rotation: 12 });
    model = movePlacedLayer(
      setCockpitType(model, ["visor"], "lhi"),
      "visor",
      2,
      4,
    );
    model = renamePart(moveMeshes(model, ["body"], "raise"), "body", "Rebuilt");
    model = addMesh(deleteLayer(model, "old"), [], "new");
    const again = splitEdge(model, ["body/nose", locked.id], 0.5, "second");
    if (!again.ok) throw Error(again.reason);
    model = { ...again.model, light: { ...model.light, elevation: 43.75 } };
    const saved = JSON.parse(serializeModel(model) ?? "");
    expect(saved).toMatchObject({
      version: "2.2.3",
      extra,
      light: { extra, elevation: 43.75 },
    });
    expect(saved.parts).toEqual([
      { ...initial.parts[1], cockpit: "lhi", x: 2, y: 4 },
      {
        ...initial.parts[0],
        name: "Rebuilt",
        stamps: [expect.objectContaining({ id: "mark", rotation: 12, extra })],
      },
      { kind: "mesh", id: "new", name: "Mesh 2", colormap: "ship" },
    ]);
    for (const node of saved.nodes) {
      expect(node.extra).toEqual(
        initial.nodes.some((old) => old.id === node.id) ? extra : undefined,
      );
      if (node.id === locked.id)
        expect(node.edgeLock).toMatchObject({ extra, t: 0.3 });
    }
    for (const face of saved.faces) {
      expect(face.extra).toEqual(
        initial.faces.some((old) => old.id === face.id) ? extra : undefined,
      );
    }
    expect(
      saved.panels.map((panel: { extra?: unknown }) => panel.extra),
    ).toEqual([extra, extra]);
    expect(decodeModel(JSON.stringify(saved))).toEqual({
      kind: "valid",
      model: saved,
    });
  });
});

describe("circle format", () => {
  const disc = {
    kind: "circle",
    id: "rim",
    x: 102.13,
    y: -93.14,
    radius: 100.002,
    colormap: "weapon",
    appearance: "raised",
    extra: { values: [null, 1, { enabled: false }] },
  };

  it("migrates a 1.1 circle and locked panels without snapping or changing layer order", () => {
    const seed = addCockpit(seedModel(), [], "visor");
    const split = splitEdge(
      {
        ...seed,
        nodes: seed.nodes.map((node) =>
          node.id === "body/spine" ? { ...node, z: 3.125 } : node,
        ),
      },
      ["body/nose", "body/spine"],
      0.35,
      "split",
    );
    if (!split.ok) throw Error(split.reason);
    const { nodes, faces, panels, parts } = split.model;
    expect(panels).toHaveLength(2);
    expect(nodes.some((node) => node.edgeLock)).toBe(true);
    const circle = { ...disc, name: "Rim" };
    const source = {
      ...split.model,
      version: "1.1.0",
      parts: [parts[0], circle, parts[1]],
    };
    const result = decodeModel(JSON.stringify(source));
    if (result.kind !== "valid") throw Error(result.kind);
    expect(result.model.parts[1]).toEqual({
      ...circle,
      x: disc.x * 0.65,
      y: disc.y * 0.65,
      radius: disc.radius * 0.65,
    });
    expect(result.model.parts.map((part) => part.id)).toEqual([
      "body",
      "rim",
      "visor",
    ]);
    expect(result.model.nodes).toEqual(
      nodes.map((node) => ({
        ...node,
        x: node.x * 0.65,
        y: node.y * 0.65,
        z: node.z * 0.65,
      })),
    );
    expect(result.model).toMatchObject({
      version: "2.0.0",
      faces,
      panels,
      light: source.light,
    });
    expect(decodeModel(serializeModel(result.model) ?? "")).toEqual({
      kind: "valid",
      model: result.model,
    });
  });

  it("counts explicit names first and retains exact values and extensions through edits", () => {
    const seed = seedModel();
    const parts = [
      ...seed.parts,
      disc,
      { ...disc, id: "base", name: "Circle 1" },
      { ...disc, id: "inner" },
    ];
    const decoded = decodeModel(JSON.stringify({ ...seed, parts }));
    if (decoded.kind !== "valid") throw Error(decoded.kind);
    const edited = setCircleAxis(decoded.model, ["rim"], "x", 3);
    const saved = serializeModel(edited) ?? "";
    expect(JSON.parse(saved).parts).toEqual([
      seed.parts[0],
      { ...disc, name: "Circle 2", x: 3 },
      parts[2],
      { ...parts[3], name: "Circle 3" },
    ]);
    expect(decodeModel(saved)).toEqual({ kind: "valid", model: edited });
  });

  it("rejects malformed circles and legacy circles", () => {
    const seed = seedModel();
    for (const defect of [
      { radius: 0 },
      { radius: -1 },
      { radius: undefined },
      { x: undefined },
      { y: null },
      { colormap: undefined },
      { appearance: "flat" },
      { appearance: undefined },
      { name: "" },
      { id: "body" },
    ]) {
      const parts = [...seed.parts, { ...disc, ...defect }];
      expect(decodeModel(JSON.stringify({ ...seed, parts })).kind).toBe(
        "invalid",
      );
    }
    expect(
      decodeModel(
        JSON.stringify({ ...seed, version: 0, parts: [...seed.parts, disc] }),
      ).kind,
    ).toBe("invalid");
    expect(
      serializeModel({ ...seed, parts: [null] } as unknown as Model),
    ).toBeNull();
  });

  it("upgrades only 1.0.0 on migration and retains higher versions on first use", () => {
    const seed = addCockpit(seedModel(), [], "visor");
    const input = {
      ...seed,
      version: "1.0.0",
      extra: [1, { a: false }],
      parts: [
        seed.parts[0],
        { kind: "future", id: "hidden", data: [1, 2] },
        seed.parts[1],
      ],
    };
    const json = JSON.stringify(input);
    expect(JSON.parse(migrateModelV1_0(json) ?? "")).toEqual({
      ...input,
      version: "1.1.0",
    });
    for (const version of [0, undefined, "1.1.0", "2.0.0"])
      expect(migrateModelV1_0(JSON.stringify({ ...seed, version }))).toBeNull();
  });
});

describe("world-unit migration", () => {
  it("scales placements and stamps while retaining angles and minimum mirrors", () => {
    const seed = seedModel(0.25);
    const legacy = {
      ...seed,
      version: "1.1.0",
      parts: seed.parts.map((part) =>
        part.kind === "mesh"
          ? {
              ...part,
              stamps: [
                {
                  id: "stamp",
                  name: "Stamp",
                  dataUrl: TINY_PNG,
                  x: 2,
                  y: -3,
                  width: 4,
                  height: 5,
                  rotation: 17,
                },
              ],
            }
          : part,
      ),
      stabilizers: [{ x: 3, y: -4, aim: 37, side: 1 as const }],
    };
    const converted = migrateModelV2(JSON.stringify(legacy));
    expect(converted).not.toBeNull();
    const model = JSON.parse(converted ?? "");
    expect(
      model.nodes.find((node: { x: number }) => node.x === 0.1625),
    ).toBeDefined();
    expect(model.parts[0].stamps[0]).toMatchObject({
      x: 1.3,
      y: -3 * 0.65,
      width: 2.6,
      height: 3.25,
      rotation: 17,
    });
    expect(model.stabilizers[0]).toMatchObject({
      x: 3 * 0.65,
      y: -2.6,
      aim: 37,
    });
    expect(migrateModelV2(converted ?? "")).toBeNull();
  });

  it("rejects out-of-range source heights even when scaling would bring them into range", () => {
    const seed = seedModel();
    const nodes = seed.nodes.map((node) =>
      node.id === "body/spine" ? { ...node, z: 13 } : node,
    );
    const { version: _version, ...unversioned } = { ...seed, nodes };
    expect(convertUnversionedModel(JSON.stringify(unversioned))).toBeNull();
    expect(migrateLegacyModel(JSON.stringify(unversioned))).toBeNull();
    expect(
      migrateLegacyModel(JSON.stringify({ ...unversioned, version: 0 })),
    ).toBeNull();
    expect(
      migrateModelV1_0(JSON.stringify({ ...seed, nodes, version: "1.0.0" })),
    ).toBeNull();
    for (const version of [0, "1.1.0", "1.4.3"]) {
      const json = JSON.stringify({ ...seed, nodes, version });
      expect(decodeModel(json)).toEqual({ kind: "invalid" });
      expect(migrateModelV2(json)).toBeNull();
    }
  });

  it("round-trips current off-step heights within world-unit bounds", () => {
    for (const z of [-64, 3.12, 64]) {
      const seed = seedModel();
      const model = {
        ...seed,
        nodes: seed.nodes.map((node) =>
          node.id === "body/spine" ? { ...node, z } : node,
        ),
      };
      expect(decodeModel(serializeModel(model) ?? "")).toEqual({
        kind: "valid",
        model,
      });
    }
  });

  it("converts legacy geometry once and rejects opaque legacy layers", () => {
    const legacy = { ...seedModel(), version: "1.1.0" };
    const decoded = decodeModel(JSON.stringify(legacy));
    expect(decoded.kind).toBe("valid");
    if (decoded.kind !== "valid") return;
    expect(decoded.migrated).toBe(true);
    expect(decoded.model.version).toBe("2.0.0");
    expect(decoded.model.nodes[0].y).toBe(legacy.nodes[0].y * 0.65);
    const reopened = decodeModel(serializeModel(decoded.model) ?? "");
    expect(reopened).toEqual({ kind: "valid", model: decoded.model });
    expect(
      decodeModel(
        JSON.stringify({
          ...legacy,
          parts: [...legacy.parts, { kind: "future", id: "future" }],
        }),
      ),
    ).toEqual({ kind: "unsupported", reason: "unsafe-legacy-geometry" });
  });
});

describe("draft migration", () => {
  for (const [directory, count] of [
    ["lhi-bug", 36],
    ["advanced-corvette-mk1", 51],
  ] as const) {
    it(`preserves ${directory} geometry and all face fills`, () => {
      const svg = readFileSync(
        `apps/web/public/studies/${directory}/01-shipcad-draft.svg`,
        "utf8",
      );
      const metadata = svg.match(
        /<metadata id="shipcad-model">([\s\S]*?)<\/metadata>/,
      )?.[1];
      if (!metadata) throw Error("Missing metadata");
      const json = metadata
        .replace(/&quot;/g, '"')
        .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
        .replace(/&amp;/g, "&");
      const source = JSON.parse(json) as Model;
      const migrated = migrateModelV2(json);
      expect(migrated).not.toBeNull();
      const result = decodeModel(migrated ?? "");
      if (result.kind !== "valid") throw Error(result.kind);
      expect(result.model.faces).toHaveLength(count);
      expect(resolveFaces(result.model).map((face) => face.color)).toEqual(
        resolveFaces(source).map((face) => face.color),
      );
      for (const axis of ["x", "y", "z"] as const) {
        expect(Math.min(...result.model.nodes.map((n) => n[axis]))).toBeCloseTo(
          Math.min(...source.nodes.map((n) => n[axis])) * 0.65,
          10,
        );
        expect(Math.max(...result.model.nodes.map((n) => n[axis]))).toBeCloseTo(
          Math.max(...source.nodes.map((n) => n[axis])) * 0.65,
          10,
        );
      }
    });
  }
});

describe("standalone migration scripts", () => {
  it("keeps the previous converters and upgrades their output", () => {
    const { version: _version, light: _light, ...legacy } = seedModel();
    const run = (script: string, input: string) =>
      execFileSync(
        process.execPath,
        [`scripts/migrate-shipcad-${script}.mjs`],
        { input, encoding: "utf8" },
      );
    const v1 = run("v0", JSON.stringify(legacy));
    expect(JSON.parse(v1).version).toBe("1.0.0");
    const v11 = run("v1.0.0", v1);
    expect(JSON.parse(v11).version).toBe("1.1.0");
    const v2 = run("v2.0.0", v11);
    expect(JSON.parse(v2).version).toBe("2.0.0");
    expect(decodeModel(v2).kind).toBe("valid");
  });
});
