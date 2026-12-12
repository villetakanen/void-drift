import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import { moveCockpit, setCockpitType } from "./cockpit";
import { addMesh, deleteLayer, moveMeshes, renamePart } from "./mesh-order";
import { updateMeshStamp } from "./mesh-stamps";
import { lightVector } from "./model";
import { DEFAULT_LIGHT, type Model } from "./model-schema";
import { setNodeSlide } from "./node-position";
import {
  convertUnversionedModel,
  decodeModel,
  migrateLegacyModel,
  serializeModel,
} from "./saved-model";
import { splitEdge } from "./split-edge";
import { TINY_PNG } from "./test-png";

describe("model file codec", () => {
  it("round-trips model facts at the current writer version", () => {
    const model = seedModel();
    const json = serializeModel(model);
    expect(json).not.toBeNull();
    expect(JSON.parse(json ?? "").version).toBe("1.0.0");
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
    model = moveCockpit(setCockpitType(model, ["visor"], "lhi"), "visor", 2, 4);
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
