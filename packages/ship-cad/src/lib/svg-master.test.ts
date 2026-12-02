import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import {
  groupMeshStampPieces,
  projectMeshStamp,
} from "./mesh-stamp-projection";
import { resolveFaces } from "./model";
import type { Model } from "./model-schema";
import { toSvgMaster } from "./svg-master";
import { TINY_PNG } from "./test-png";

describe("SVG master", () => {
  it("exports an empty document and ignores loose nodes", () => {
    const seed = seedModel();
    const model = { ...seed, faces: [], panels: [] };
    expect(toSvgMaster(model)).toContain('viewBox="0 0 1 1"');
  });

  it("draws fills, conformed stamps and cockpits in layer order, without editor data", () => {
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
    expect(svg.split(TINY_PNG)).toHaveLength(2);
    expect(svg.match(/<use /g)).toHaveLength(
      groupMeshStampPieces(pieces).length,
    );
    expect(svg).toContain(`matrix(${pieces[0].transform.join(" ")})`);
    expect(svg.indexOf("<path d=")).toBeLessThan(svg.indexOf("<use "));
    expect(svg.indexOf("<use ")).toBeLessThan(svg.lastIndexOf("<image x="));
    expect(svg).not.toContain("secret");
    expect(svg).not.toContain("onload=");
    expect(svg).toBe(toSvgMaster(model));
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
    expect(toSvgMaster(model)).not.toContain("example.com");
  });
});
