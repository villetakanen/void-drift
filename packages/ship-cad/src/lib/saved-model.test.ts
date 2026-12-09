import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import {
  convertUnversionedModel,
  decodeModel,
  serializeModel,
} from "./saved-model";

describe("model file codec", () => {
  it("round-trips model facts with a numeric version", () => {
    const model = seedModel();
    const json = serializeModel(model);
    expect(json).not.toBeNull();
    expect(JSON.parse(json ?? "").version).toBe(0);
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
    const seed = seedModel();
    const input = {
      ...seed,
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
});
