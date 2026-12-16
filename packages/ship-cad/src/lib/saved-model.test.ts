import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import { addCircle, setCircleAxis } from "./circle";
import { addCockpit, setCockpitType } from "./cockpit";
import { addMesh, deleteLayer, moveMeshes, renamePart } from "./mesh-order";
import { updateMeshStamp } from "./mesh-stamps";
import { lightVector } from "./model";
import { DEFAULT_LIGHT, type Model, modelSchema } from "./model-schema";
import { setNodeSlide } from "./node-position";
import { movePlacedLayer } from "./placed-layer";
import {
  convertUnversionedModel,
  decodeModel,
  hasOpaqueLayers,
  migrateLegacyModel,
  migrateModelV1_0,
  serializeModel,
} from "./saved-model";
import { splitEdge } from "./split-edge";
import { TINY_PNG } from "./test-png";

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
      expect(reopened.model.stabilizers).toEqual([pair]);
      expect(
        JSON.parse(serializeModel({ ...reopened.model, stabilizers: [] }) ?? "")
          .version,
      ).toBe(saved.version);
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
    expect(JSON.parse(json ?? "").version).toBe("1.1.0");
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
        version: "1.5.2",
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
      version: "1.5.2",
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

  it("normalizes defaults in canonical and legacy inputs without moving coordinates", () => {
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
    expect(result.model.nodes).toEqual(input.nodes);
    expect(lightVector(result.model.light)).toEqual({
      x: -2 / 3,
      y: -1 / 3,
      z: 2 / 3,
    });
    expect(result.model.version).toBe("1.0.0");
    for (const legacy of [input, { ...input, version: 0 }]) {
      const migrated = migrateLegacyModel(JSON.stringify(legacy));
      expect(decodeModel(migrated ?? "")).toEqual(result);
    }
    expect(result.model.parts).toMatchObject([
      { name: "Hull", colormap: "ship" },
      { name: "Aegis/Advance Mk.2", x: 100.12, y: -9.13 },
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
      version: "1.2.3",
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
      version: "1.2.3",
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
    for (const version of ["1.0.0", "1.0.10", "1.10.3"]) {
      const source = { ...input, version };
      const decoded = decodeModel(JSON.stringify(source));
      if (decoded.kind !== "valid") throw Error(decoded.kind);
      expect(JSON.parse(serializeModel(decoded.model) ?? "")).toEqual(source);
      const added = addCircle(decoded.model, ["body"], "disc");
      expect(added.version).toBe(version === "1.10.3" ? version : "1.1.0");
      expect(
        JSON.parse(serializeModel(deleteLayer(added, "disc")) ?? ""),
      ).toEqual({ ...source, version: added.version });
    }
    for (const version of [0, undefined, "1.1.0", "2.0.0"])
      expect(migrateModelV1_0(JSON.stringify({ ...seed, version }))).toBeNull();
  });
});
