import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import { addCockpit } from "./cockpit";
import { addMesh, moveMeshes, renamePart } from "./mesh-order";
import {
  groupMeshStampPieces,
  projectMeshStamp,
} from "./mesh-stamp-projection";
import { resolveFaces } from "./model";
import type { CirclePart, Model } from "./model-schema";
import { setNodeAxis } from "./node-position";
import { decodeModel, serializeModel } from "./saved-model";
import { toSvgMaster } from "./svg-master";
import { TINY_PNG } from "./test-png";

function metadataText(svg: string): string {
  const elements = [
    ...svg.matchAll(/<metadata id="shipcad-model">(.*?)<\/metadata>/gs),
  ];
  expect(elements).toHaveLength(1);
  return elements[0][1]
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

describe("SVG master", () => {
  it("keeps world dimensions through repeated saves and SVG metadata imports", () => {
    const model = addCockpit(
      { ...seedModel(), stabilizers: [{ x: 8, y: 10, aim: 37, side: 1 }] },
      [],
      "visor",
      "aegis",
    );
    const original = toSvgMaster(model);
    expect(original).toContain('width="5.2" height="12.35"');
    let json = metadataText(original);
    for (let pass = 0; pass < 3; pass++) {
      const opened = decodeModel(json);
      if (opened.kind !== "valid") throw new Error(opened.kind);
      expect(opened.migrated).toBeUndefined();
      const saved = serializeModel(opened.model);
      if (!saved) throw new Error("Save failed");
      const reopened = decodeModel(saved);
      if (reopened.kind !== "valid") throw new Error(reopened.kind);
      const exported = toSvgMaster(reopened.model);
      expect(exported).toEqual(original);
      json = metadataText(exported);
    }
  });
  it("frames the painted slits alone and beyond other artwork", () => {
    const model: Model = {
      ...seedModel(),
      nodes: [],
      faces: [],
      panels: [],
      parts: [],
      stabilizers: [{ x: 8, y: 10, aim: 0, side: 1 }],
    };
    const svg = toSvgMaster(model);
    const box =
      svg
        .match(/viewBox="([^"]+)"/)?.[1]
        .split(" ")
        .map(Number) ?? [];
    expect(box[0]).toBeCloseTo(-10.08);
    expect(box[1]).toBeCloseTo(9.22);
    expect(box[2]).toBeCloseTo(20.16);
    expect(box[3]).toBeCloseTo(1.43);
    expect(svg.match(/stroke="#69cfff"/g)).toHaveLength(2);
    const withRim = toSvgMaster({ ...model, parts: [{ ...rim, x: 0, y: 0 }] });
    const rimBox =
      withRim
        .match(/viewBox="([^"]+)"/)?.[1]
        .split(" ")
        .map(Number) ?? [];
    expect(rimBox[0]).toBeCloseTo(-10.08);
    expect(rimBox[1]).toBeCloseTo(-4);
    expect(rimBox[2]).toBeCloseTo(20.16);
    expect(rimBox[3]).toBeCloseTo(14.65);
  });

  it("frames rotated outlet housing at both mirrored mounts", () => {
    const model: Model = {
      ...seedModel(),
      nodes: [],
      faces: [],
      panels: [],
      parts: [],
      stabilizers: [{ x: 8, y: 10, aim: 45, side: 1 }],
    };
    const svg = toSvgMaster(model);
    const [x, y, width, height] =
      svg
        .match(/viewBox="([^"]+)"/)?.[1]
        .split(" ")
        .map(Number) ?? [];
    const extent = 2.86 / Math.sqrt(2);
    expect(x).toBeCloseTo(-8 - extent);
    expect(y).toBeCloseTo(10 - 2.86 / Math.sqrt(2));
    expect(width).toBeCloseTo(16 + 2 * extent);
    expect(height).toBeGreaterThan(2.6);
  });

  it("round-trips stabilizers in model metadata after an artwork edit", () => {
    const model: Model = {
      ...seedModel(),
      stabilizers: [
        { x: 8, y: -10, aim: 90, side: 1 },
        { x: 8, y: 10, aim: 90, side: -1 },
      ],
    };
    const edited = renamePart(model, model.parts[0].id, "Edited hull");
    const decoded = decodeModel(metadataText(toSvgMaster(edited)));
    expect(decoded).toEqual({ kind: "valid", model: edited });
  });

  const rim: CirclePart = {
    kind: "circle",
    id: "rim",
    name: "Rim",
    x: 7,
    y: -3,
    radius: 4,
    appearance: "raised",
    colormap: "weapon",
  };

  it("draws concentric discs with fixed opposing Weapon gradients in layer order", () => {
    const seed = seedModel();
    const recess: CirclePart = {
      ...rim,
      id: "recess",
      name: "Recess",
      radius: Math.sqrt(5),
      appearance: "recessed",
    };
    const model = { ...seed, parts: [rim, recess, ...seed.parts] };
    const svg = toSvgMaster(model);
    expect(metadataText(svg)).toBe(serializeModel(model));
    const gradients = (source: string) =>
      source.match(/<linearGradient .*?<\/linearGradient>/g);
    const fills = gradients(svg);
    expect(fills).toHaveLength(2);
    const bright = 'stop-color="lch(36.7% 5.2 260.4)"';
    const dark = 'stop-color="lch(14.8% 4.3 258.6)"';
    expect(fills?.[0]).toContain(
      `<stop offset="0%" ${bright}/><stop offset="100%" ${dark}/>`,
    );
    expect(fills?.[1]).toContain(
      'gradientUnits="userSpaceOnUse" x1="5" y1="-4" x2="9" y2="-2"',
    );
    expect(fills?.[1]).toContain(
      `<stop offset="0%" ${dark}/><stop offset="100%" ${bright}/>`,
    );
    expect(svg).toContain(
      '<circle cx="7" cy="-3" r="4" fill="url(#circle-0)"/>',
    );
    expect(svg).toMatch(/<circle .*#circle-0.*<circle .*#circle-1.*<path /s);
    expect(
      gradients(
        toSvgMaster({ ...model, light: { direction: 90, elevation: 0 } }),
      ),
    ).toEqual(fills);
  });

  it("frames the full disc even at extreme finite centres and radii", () => {
    const model = {
      ...seedModel(),
      nodes: [],
      faces: [],
      panels: [],
      parts: [rim],
    };
    expect(toSvgMaster(model)).toContain('viewBox="3 -7 8 8"');
    const remote = { ...rim, x: Number.MAX_VALUE };
    expect(toSvgMaster({ ...model, parts: [remote] })).toContain(
      'viewBox="-4 -4 8 8"',
    );
    const huge = { ...model, parts: [{ ...remote, radius: Number.MAX_VALUE }] };
    const svg = toSvgMaster(huge);
    expect(svg).not.toMatch(/Infinity|NaN/);
    expect(metadataText(svg)).toBe(serializeModel(huge));
  });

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
    const relit = toSvgMaster({
      ...model,
      light: { direction: 90, elevation: 0 },
    });
    expect(relit.match(/<image [^>]+>/g)).toEqual(svg.match(/<image [^>]+>/g));
    expect(relit.match(/<use [^>]+>/g)).toEqual(svg.match(/<use [^>]+>/g));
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
    const text = metadataText(svg);
    expect(JSON.parse(text)).toEqual(JSON.parse(serializeModel(model) ?? ""));
    expect(svg).not.toContain("\u0001");
    expect(svg).not.toMatch(/[\uFFFE\uFFFF]/);
    expect(text).toContain("\\ufffe\\uffff");
  });

  it("reopens the same fills and future fields after reorder, rename and relighting", () => {
    const seed = addMesh(seedModel(), [], "empty");
    const extension = {
      ramps: [
        ["warm", "cool"],
        [5, 0],
      ],
      caption: "A & B",
    };
    const source = {
      ...seed,
      version: "2.12.3",
      extension,
      parts: seed.parts.map((part) => ({ ...part, owner: part.id })),
      light: { ...seed.light, extension },
    };
    const opening = decodeModel(JSON.stringify(source));
    if (opening.kind !== "valid") throw new Error("Cannot open future model");
    const ridge = setNodeAxis(opening.model, ["body/spine"], "z", 12);
    const reordered = moveMeshes(ridge, ["body"], "raise");
    const renamed = renamePart(reordered, "body", "Ridge & deck");
    const edited = {
      ...renamed,
      light: { ...renamed.light, direction: 90, elevation: 0 },
    };
    const exported = toSvgMaster(edited);
    const json = metadataText(exported);
    expect(JSON.parse(json)).toEqual(JSON.parse(serializeModel(edited) ?? ""));
    expect(JSON.parse(json)).toMatchObject({
      version: source.version,
      extension,
      parts: [
        { id: "empty", owner: "empty" },
        { id: "body", owner: "body", name: "Ridge & deck" },
      ],
      light: { direction: 90, elevation: 0, extension },
    });
    const reopened = decodeModel(json);
    if (reopened.kind !== "valid") throw new Error("Cannot reopen SVG artwork");
    const fills = (svg: string) =>
      [...svg.matchAll(/<path [^>]*fill="([^"]+)"/g)].map((match) => match[1]);
    expect(fills(exported)).toEqual(
      resolveFaces(edited).map((face) => face.color),
    );
    expect(fills(exported)).not.toEqual(fills(toSvgMaster(renamed)));
    expect(fills(toSvgMaster(reopened.model))).toEqual(fills(exported));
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
    expect(box[0]).toBeLessThanOrEqual(13 - 2.0640412);
    expect(box[0] + box[2]).toBeGreaterThanOrEqual(13 + 2.06636755);
    expect(box[1]).toBeLessThanOrEqual(-7 - 5.7212038);
    expect(box[1] + box[3]).toBeGreaterThanOrEqual(-7 + 5.66171125);
    expect(box[2]).toBeLessThan(4.355);
    expect(box[3]).toBeLessThan(11.7);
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

it("retains 2.1.0 coordinates and unfamiliar mesh data through rename and SVG export", () => {
  const seed = seedModel();
  const input = {
    ...seed,
    version: "2.1.0",
    parts: seed.parts.map((part) => ({ ...part, unfamiliar: { value: 42 } })),
  };
  const decoded = decodeModel(JSON.stringify(input));
  if (decoded.kind !== "valid") throw new Error(decoded.kind);
  const edited = renamePart(decoded.model, "body", "Rebuilt");
  const expected = {
    ...input,
    parts: input.parts.map((part) => ({ ...part, name: "Rebuilt" })),
  };
  expect(JSON.parse(serializeModel(edited) ?? "")).toEqual(expected);
  expect(JSON.parse(metadataText(toSvgMaster(edited)))).toEqual(expected);
});
