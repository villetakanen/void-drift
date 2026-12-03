import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import {
  groupMeshStampPieces,
  projectMeshStamp,
} from "./mesh-stamp-projection";
import { resolveFaces } from "./model";
import type { Model } from "./model-schema";
import { serializeModel } from "./saved-model";
import { toSvgMaster } from "./svg-master";
import { TINY_PNG } from "./test-png";

describe("SVG master", () => {
  it("exports an empty document and ignores loose nodes", () => {
    const seed = seedModel();
    const model = { ...seed, faces: [], panels: [] };
    expect(toSvgMaster(model)).toContain('viewBox="0 0 1 1"');
  });

  it("draws fills, conformed stamps and cockpits in layer order", () => {
    const seed = seedModel();
    const mesh = seed.parts[0];
    if (mesh.kind !== "mesh") throw new Error("expected mesh");
    const stamp = {
      id: '" onload="bad',
      name: "secret",
      dataUrl: TINY_PNG,
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      rotation: 20,
    };
    const stampedMesh = { ...mesh, stamps: [stamp] };
    const model: Model = {
      ...seed,
      parts: [
        stampedMesh,
        {
          kind: "cockpit",
          id: "cockpit",
          name: "secret cockpit",
          cockpit: "aegis",
          x: 30,
          y: -4,
        },
      ],
    };
    const svg = toSvgMaster(model);
    const pieces = projectMeshStamp(resolveFaces(model, mesh.id), stamp);
    expect(pieces.length).toBeGreaterThan(1);
    expect(svg.split(TINY_PNG)).toHaveLength(3);
    expect(svg.match(/<use /g)).toHaveLength(
      groupMeshStampPieces(pieces).length,
    );
    expect(svg).toContain(`matrix(${pieces[0].transform.join(" ")})`);
    expect(svg.indexOf("<path d=")).toBeLessThan(svg.indexOf("<use "));
    expect(svg.indexOf("<use ")).toBeLessThan(svg.lastIndexOf("<image x="));
    expect(svg).toContain("secret");
    expect(svg).not.toContain(' onload="bad');
    expect(svg).toBe(toSvgMaster(model));
  });

  it("preserves canonical invisible data and XML-sensitive text", () => {
    const seed = seedModel();
    const model: Model = {
      ...seed,
      parts: [
        ...seed.parts,
        {
          kind: "mesh",
          colormap: "ship",
          id: "empty\u0001\uFFFE\uFFFF",
          name: "A & <B> ]]> 🚀",
          stamps: [
            {
              id: "stamp",
              name: "Off face",
              dataUrl: TINY_PNG,
              x: 10000,
              y: 10000,
              width: 1,
              height: 1,
              rotation: 0,
            },
          ],
        },
      ],
    };
    const svg = toSvgMaster(model);
    const metadata = svg.match(
      /<metadata id="shipcad-model">(.*?)<\/metadata>/g,
    );
    expect(metadata).toHaveLength(1);
    const text = metadata?.[0]
      .replace(/^<metadata id="shipcad-model">|<\/metadata>$/g, "")
      .replaceAll("&quot;", '"')
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&amp;", "&");
    expect(JSON.parse(text ?? "")).toEqual(
      JSON.parse(serializeModel(model) ?? ""),
    );
    expect(svg).not.toContain("\u0001");
    expect(svg).not.toMatch(/[\uFFFE\uFFFF]/);
    expect(text).toContain("\\ufffe\\uffff");
  });

  it.each([1e7, 1e15, 1e30, 1e99, 1e101])(
    "frames a cockpit at %s by its footprint without losing metadata",
    (position) => {
      const seed = seedModel();
      const model: Model = {
        ...seed,
        nodes: [],
        faces: [],
        panels: [],
        parts: [
          {
            kind: "cockpit",
            id: "far",
            name: "Far",
            cockpit: "aegis",
            x: position,
            y: position,
          },
        ],
      };
      const svg = toSvgMaster(model);
      const box =
        svg
          .match(/viewBox="([^"]+)"/)?.[1]
          .split(" ")
          .map(Number) ?? [];
      expect(box).toHaveLength(4);
      expect(box[2]).toBeGreaterThan(1);
      expect(box[3]).toBeGreaterThan(1);
      expect(box[2]).toBeLessThan(1000);
      expect(box[3]).toBeLessThan(1000);
      expect(svg).toContain('xlink:href="data:image/svg+xml,');
      expect(svg).toContain(JSON.stringify(position));
      const atOrigin = toSvgMaster({
        ...model,
        parts: model.parts.map((part) => ({ ...part, x: 0, y: 0 })),
      });
      expect(svg.match(/viewBox="[^"]+"/)?.[0]).toBe(
        atOrigin.match(/viewBox="[^"]+"/)?.[0],
      );
      expect(svg.match(/<image x="[^"]+" y="[^"]+"/)?.[0]).toBe(
        atOrigin.match(/<image x="[^"]+" y="[^"]+"/)?.[0],
      );
    },
  );

  it("contains the painted Mk.2 curves and miter joins in a tight export", () => {
    const model: Model = {
      ...seedModel(),
      nodes: [],
      faces: [],
      panels: [],
      parts: [
        {
          kind: "cockpit",
          id: "mk2",
          name: "Mk.2",
          cockpit: "aegis-advance-mk2",
          x: 13,
          y: -7,
        },
      ],
    };
    const box =
      toSvgMaster(model)
        .match(/viewBox="([^"]+)"/)?.[1]
        .split(" ")
        .map(Number) ?? [];
    expect(box).toHaveLength(4);
    // Cubic derivative roots plus 0.175 stroke radius bound the sides;
    // endpoint-tangent miter intersections give the bow and stern extrema.
    // Rounded outward independently of the catalog's sampled footprint.
    expect(box[0]).toBeLessThanOrEqual(13 - 3.175448);
    expect(box[0] + box[2]).toBeGreaterThanOrEqual(13 + 3.179027);
    expect(box[1]).toBeLessThanOrEqual(-7 - 8.801852);
    expect(box[1] + box[3]).toBeGreaterThanOrEqual(-7 + 8.710325);
    expect(box[2]).toBeLessThan(6.7);
    expect(box[3]).toBeLessThan(18);
  });

  it("frames opposite extreme cockpit coordinates with finite dimensions", () => {
    const seed = seedModel();
    const model: Model = {
      ...seed,
      parts: [
        ...seed.parts,
        ...[-Number.MAX_VALUE, Number.MAX_VALUE].map((x, i) => ({
          kind: "cockpit" as const,
          id: `extreme-${i}`,
          name: "Extreme",
          cockpit: "aegis" as const,
          x,
          y: -x,
        })),
      ],
    };
    const svg = toSvgMaster(model);
    const box =
      svg
        .match(/viewBox="([^"]+)"/)?.[1]
        .split(" ")
        .map(Number) ?? [];
    expect(box).toHaveLength(4);
    expect(box.every(Number.isFinite)).toBe(true);
    expect(box[2]).toBeGreaterThan(0);
    expect(box[3]).toBeGreaterThan(0);
    expect(svg).not.toMatch(/(?:Infinity|NaN)/);
    expect(svg).toContain(`${Number.MAX_VALUE}`);
  });

  it("exports an on-face stamp with an extreme finite rotation", () => {
    const seed = seedModel();
    const mesh = seed.parts[0];
    if (mesh.kind !== "mesh") throw new Error("expected mesh");
    const model: Model = {
      ...seed,
      parts: [
        {
          ...mesh,
          stamps: [
            {
              id: "extreme",
              name: "Extreme",
              dataUrl: TINY_PNG,
              x: 0,
              y: 0,
              width: 100,
              height: 100,
              rotation: 1e308,
            },
          ],
        },
      ],
    };
    const svg = toSvgMaster(model);
    expect(svg).toContain("<use ");
    expect(svg).toContain("1e+308");
  });

  it("rejects unsafe image references", () => {
    const seed = seedModel();
    const mesh = seed.parts[0];
    if (mesh.kind !== "mesh") throw new Error("expected mesh");
    const model = {
      ...seed,
      parts: [
        {
          ...mesh,
          stamps: [
            {
              id: "unsafe",
              name: "unsafe",
              dataUrl: 'https://example.com/" onload="bad',
              x: 0,
              y: 0,
              width: 20,
              height: 20,
              rotation: 0,
            },
          ],
        },
      ],
    };
    expect(() => toSvgMaster(model)).toThrow("Cannot export an invalid model");
  });
});
