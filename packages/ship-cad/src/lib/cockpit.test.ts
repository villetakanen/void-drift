import {
  AEGIS_VISOR_MK2_FOOTPRINT_INPUT,
  AEGIS_VISOR_MK2_SVG,
  AEGIS_VISOR_OUTLINE,
  AEGIS_VISOR_SVG,
} from "@void-drift/core/ships/aegis-visor";
import { COCKPIT_IDS } from "@void-drift/design-system/cockpits";
import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import {
  addCockpit,
  cockpitShapes,
  hitCockpit,
  moveCockpit,
  removeCockpits,
  setCockpitAxis,
  setCockpitType,
} from "./cockpit";
import { getCockpit, toCockpitSvgStamp } from "./cockpit-catalog";
import { addMesh } from "./mesh-order";
import { modelSchema } from "./model-schema";

it.each(["aegis", "aegis-advance-mk2"] as const)(
  "scopes all %s visor references independently across two stamps",
  (id) => {
    const stamps = [toCockpitSvgStamp(id), toCockpitSvgStamp(id)];
    const allIds = new Set<string>();
    for (const stamp of stamps) {
      const markup = `${stamp.defs}${stamp.group}`;
      const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
      const urls = [...markup.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);
      const hrefs = [...markup.matchAll(/\bhref="#([^"]+)"/g)].map((m) => m[1]);
      expect(ids.length).toBeGreaterThan(0);
      expect(urls.length).toBeGreaterThan(0);
      expect(hrefs.length).toBeGreaterThan(0);
      for (const id of ids) {
        expect(allIds.has(id)).toBe(false);
        allIds.add(id);
      }
      for (const ref of [...urls, ...hrefs]) expect(ids).toContain(ref);
    }
  },
);

describe("catalog footprints", () => {
  it("uses the Core master and expands its outline to the painted perimeter", () => {
    const cockpit = getCockpit("aegis");
    expect(cockpit.svg).toBe(AEGIS_VISOR_SVG);
    if (cockpit.footprint.kind !== "polygon")
      throw new Error("expected polygon");
    expect(cockpit.footprint.points).toHaveLength(AEGIS_VISOR_OUTLINE.length);
    const outlineWidth = Math.max(...AEGIS_VISOR_OUTLINE.map(([x]) => x));
    expect(Math.max(...cockpit.footprint.points.map(([x]) => x))).toBeCloseTo(
      outlineWidth + 0.175,
    );
    expect(
      hitCockpit(
        { cockpit: "aegis", x: 0, y: 0 },
        { x: outlineWidth + 0.1, y: 0 },
      ),
    ).toBe(true);
  });
  it("uses the Mk.2 Core master and its sampled outline", () => {
    const cockpit = getCockpit("aegis-advance-mk2");
    expect(cockpit.svg).toBe(AEGIS_VISOR_MK2_SVG);
    expect(cockpit.footprint.kind).toBe("polygon");
    if (cockpit.footprint.kind !== "polygon")
      throw new Error("expected polygon");
    expect(cockpit.footprint.points).toHaveLength(
      AEGIS_VISOR_MK2_FOOTPRINT_INPUT.length,
    );
  });
  it.each(COCKPIT_IDS)("translates and hits %s", (id) => {
    const placed = { cockpit: id, x: 11, y: -7 };
    const footprint = getCockpit(id).footprint;
    const [shape] = cockpitShapes(placed);
    expect(hitCockpit(placed, { x: 11, y: -7 })).toBe(true);
    expect(hitCockpit(placed, { x: 30, y: 30 })).toBe(false);
    if (footprint.kind === "circle") {
      expect(shape).toHaveLength(64);
      expect(shape[0]).toEqual({ x: 11 + footprint.radius, y: -7 });
      const angle = Math.PI / 64;
      expect(
        hitCockpit(placed, {
          x: 11 + (footprint.radius - 0.0001) * Math.cos(angle),
          y: -7 + (footprint.radius - 0.0001) * Math.sin(angle),
        }),
      ).toBe(true);
      expect(
        hitCockpit(placed, { x: 11 + footprint.radius + 0.001, y: -7 }),
      ).toBe(false);
    } else {
      expect(shape).toEqual(
        footprint.points.map(([x, y]) => ({ x: x + 11, y: y - 7 })),
      );
      expect(hitCockpit(placed, shape[0])).toBe(true);
    }
  });
});

it("hits the Advance curved painted perimeter rather than its viewBox", () => {
  const placed = { cockpit: "aegis-advance-mk2" as const, x: 0, y: 0 };
  expect(hitCockpit(placed, { x: 0, y: -8.65 })).toBe(true);
  expect(hitCockpit(placed, { x: 3.1, y: 5 })).toBe(true);
  expect(hitCockpit(placed, { x: 3.3, y: 5 })).toBe(false);
  expect(hitCockpit(placed, { x: 2, y: -7 })).toBe(false);
});

describe("cockpit model edits", () => {
  const seed = addMesh(seedModel(), [], "fin");
  it("inserts above the latest selected layer or at the end and rejects reused identities", () => {
    const model = addCockpit(seed, ["fin", "body"], "c");
    expect(model.parts.map((p) => p.id)).toEqual(["body", "fin", "c"]);
    expect(
      addCockpit(seed, ["body"], "c", "lhi").parts.map((p) => p.id),
    ).toEqual(["body", "c", "fin"]);
    expect(addCockpit(seed, [], "c").parts[2]).toEqual({
      kind: "cockpit",
      id: "c",
      cockpit: "aegis",
      name: "Advance visor Mk.1",
      x: 0,
      y: 0,
    });
    for (const id of ["", "body", seed.nodes[0].id, seed.faces[0].id])
      expect(() => addCockpit(seed, [], id)).toThrow();
  });
  it("changes default names but preserves custom names and ignores meshes", () => {
    let model = addCockpit(seed, [], "a");
    model = addCockpit(model, [], "b", "lhi");
    model = {
      ...model,
      parts: model.parts.map((p) =>
        p.id === "b" ? { ...p, name: "Nose glass" } : p,
      ),
    };
    const next = setCockpitType(model, ["a", "b", "body", "unknown"], "daehan");
    expect(next.parts.slice(-2)).toMatchObject([
      { cockpit: "daehan", name: "Daehan cockpit" },
      { cockpit: "daehan", name: "Nose glass" },
    ]);
    expect(modelSchema.safeParse(next).success).toBe(true);
    expect(setCockpitType(next, ["a"], "daehan")).toBe(next);
  });
  it("restores both Aegis masters and updates only default names", () => {
    let model = addCockpit(seed, [], "a");
    model = addCockpit(model, [], "b", "aegis-advance-mk2");
    const saved = JSON.parse(JSON.stringify(model));
    delete saved.parts.at(-1).name;
    const restored = modelSchema.parse(saved);
    expect(restored.parts.slice(-2)).toMatchObject([
      { cockpit: "aegis", name: "Advance visor Mk.1" },
      { cockpit: "aegis-advance-mk2", name: "Aegis/Advance Mk.2" },
    ]);
    const next = setCockpitType(restored, ["a", "b"], "daehan");
    expect(next.parts.slice(-2)).toMatchObject([
      { cockpit: "daehan", name: "Daehan cockpit" },
      { cockpit: "daehan", name: "Daehan cockpit" },
    ]);
  });
  it("preserves a legacy supplied name when changing type", () => {
    const model = addCockpit(seed, [], "a");
    const saved = JSON.parse(JSON.stringify(model));
    saved.parts.at(-1).name = "Aegis cockpit";
    const restored = modelSchema.parse(saved);
    expect(restored.parts.at(-1)).toMatchObject({
      cockpit: "aegis",
      name: "Aegis cockpit",
    });
    expect(
      setCockpitType(restored, ["a"], "daehan").parts.at(-1),
    ).toMatchObject({ cockpit: "daehan", name: "Aegis cockpit" });
  });
  it("snaps and clamps each axis, without changing other parts or the other axis", () => {
    const model = addCockpit(seed, [], "a");
    const x = setCockpitAxis(model, ["a", "body"], "x", -100);
    expect(x.parts.at(-1)).toMatchObject({ x: -64, y: 0 });
    const y = setCockpitAxis(x, ["a"], "y", 1.13);
    expect(y.parts.at(-1)).toMatchObject({ x: -64, y: 1.25 });
    const moved = moveCockpit(y, "a", 100, -100);
    expect(moved.parts.at(-1)).toMatchObject({ x: 64, y: -64 });
    expect(moveCockpit(moved, "unknown", 0, 0)).toBe(moved);
    expect(() => setCockpitAxis(model, ["a"], "x", NaN)).toThrow();
    expect(() => moveCockpit(model, "a", 0, Infinity)).toThrow();
    expect(modelSchema.safeParse(moved).success).toBe(true);
  });
  it("removes only named cockpits", () => {
    const model = addCockpit(addCockpit(seed, [], "a"), [], "b");
    const next = removeCockpits(model, ["a", "body", "missing"]);
    expect(next.parts.map((p) => p.id)).toEqual(["body", "fin", "b"]);
    expect(removeCockpits(next, ["body"])).toBe(next);
  });
  it("restores finite off-range positions but rejects legacy ship drafts", () => {
    const model = addCockpit(seed, [], "a");
    const part = model.parts.at(-1);
    expect(
      modelSchema
        .parse({
          ...model,
          parts: [
            ...model.parts.slice(0, -1),
            { ...part, x: 100.12, y: -9.13 },
          ],
        })
        .parts.at(-1),
    ).toMatchObject({ x: 100.12, y: -9.13 });
    for (const ship of ["fighter", "scout", "wasp"]) {
      expect(
        modelSchema.safeParse({
          ...model,
          parts: [
            ...model.parts.slice(0, -1),
            { kind: "cockpit", id: "a", ship, x: 0, y: 0 },
          ],
        }).success,
      ).toBe(false);
    }
  });
});
