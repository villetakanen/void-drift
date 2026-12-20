import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import { colormaps } from "./colormaps";
import { addMesh } from "./mesh-order";
import { resolveFaces } from "./model";
import { modelSchema } from "./model-schema";
import { decodeModel, serializeModel } from "./saved-model";
import { toSvgMaster } from "./svg-master";

describe("mesh colormaps", () => {
  it("restores missing IDs, preserves explicit IDs and rejects unknown IDs", () => {
    const seed = seedModel();
    const legacy = {
      ...seed,
      version: "1.0.0",
      light: {
        direction: seed.light.direction,
        elevation: seed.light.elevation,
      },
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
    expect(JSON.parse(serializeModel(restored) ?? "")).toEqual({
      ...restored,
      version: "1.0.0",
    });
    expect(addMesh(restored, ["body"], "new").parts[1]).toMatchObject({
      colormap: "ship",
    });
  });

  it.each(["weapon", "adv-mk2", "chrome"] as const)(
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
      const saved = serializeModel(model);
      expect(saved).not.toBeNull();
      expect(decodeModel(saved ?? "")).toEqual({ kind: "valid", model });
      const svg = toSvgMaster(model);
      expect(svg).toContain(`fill="${colormaps[id].colors[5]}"`);
      expect(svg).toContain(`&quot;colormap&quot;:&quot;${id}&quot;`);
      expect(svg).toContain("&quot;colormap&quot;:&quot;equipment&quot;");
    },
  );
});
