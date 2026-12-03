import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import { colormaps } from "./colormaps";
import { addMesh } from "./mesh-order";
import { resolveFaces } from "./model";
import { modelSchema } from "./model-schema";
import { serializeModel } from "./saved-model";
import { toSvgMaster } from "./svg-master";

describe("mesh colormaps", () => {
  it("restores missing IDs, preserves explicit IDs and rejects unknown IDs", () => {
    const seed = seedModel();
    const legacy = {
      ...seed,
      parts: [
        { ...seed.parts[0], colormap: "weapon" },
        { kind: "mesh", id: "empty", name: "Empty" },
      ],
    };
    const restored = modelSchema.parse(legacy);
    expect(
      restored.parts.map((part) => part.kind === "mesh" && part.colormap),
    ).toEqual(["weapon", "ship"]);
    expect(
      modelSchema.safeParse({
        ...legacy,
        parts: [{ ...legacy.parts[0], colormap: "custom" }],
      }).success,
    ).toBe(false);
    expect(JSON.parse(serializeModel(restored) ?? "")).toEqual(restored);
    expect(addMesh(restored, ["body"], "new").parts[1]).toMatchObject({
      colormap: "ship",
    });
  });

  it.each(["weapon", "adv-mk2"] as const)(
    "resolves and exports %s without changing shade steps",
    (id) => {
      const seed = seedModel();
      const model = modelSchema.parse({
        ...seed,
        parts: [
          { ...seed.parts[0], colormap: id },
          { kind: "mesh", id: "empty", name: "Empty", colormap: "equipment" },
        ],
      });
      const original = resolveFaces(seed);
      const faces = resolveFaces(model);
      expect(faces.map((face) => face.shade)).toEqual(
        original.map((face) => face.shade),
      );
      expect(faces.map((face) => face.color)).toEqual(
        faces.map((face) => colormaps[id].colors[face.shade]),
      );
      const svg = toSvgMaster(model);
      expect(svg).toContain(`fill="${colormaps[id].colors[5]}"`);
      expect(svg).toContain(`&quot;colormap&quot;:&quot;${id}&quot;`);
      expect(svg).toContain("&quot;colormap&quot;:&quot;equipment&quot;");
    },
  );

  it("keeps all fixed 11-step ramps in chooser order", () => {
    expect(Object.keys(colormaps)).toEqual([
      "ship",
      "weapon",
      "equipment",
      "adv-mk2",
    ]);
    expect(Object.values(colormaps).map((ramp) => ramp.colors.length)).toEqual([
      11, 11, 11, 11,
    ]);
  });
});
