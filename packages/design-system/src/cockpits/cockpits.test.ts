import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { COCKPIT_IDS, createCockpitCatalog, isCockpitId } from "./index";

const fixture = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2.6 -6.175 5.2 12.35"><defs><linearGradient id="cockpit-aegis-glass" /></defs><path fill="url(#cockpit-aegis-glass)" /></svg>`;
const { COCKPIT_LIST, getCockpit, toCockpitSvgStamp } = createCockpitCatalog({
  svg: fixture,
  mk2: {
    svg: fixture.replaceAll("cockpit-aegis-", "cockpit-aegis-advance-mk2-"),
    footprintInput: [
      [0, -5.525],
      [1.95, 0],
      [0, 5.525],
      [-1.95, 0],
    ],
  },
  outline: [
    [0, -5.525],
    [-1.95, -1.625],
    [-1.95, 4.225],
    [0, 5.525],
    [1.95, 4.225],
    [1.95, -1.625],
  ],
});

describe("cockpit catalog", () => {
  it("identifies the approved manufacturers and geometry", () => {
    expect(COCKPIT_IDS).toEqual([
      "daehan",
      "aegis",
      "aegis-advance-mk2",
      "lhi",
    ]);
    expect(
      COCKPIT_LIST.map(({ name, manufacturer, dimensions }) => [
        name,
        manufacturer,
        dimensions.length,
        dimensions.width,
      ]),
    ).toEqual([
      ["Daehan cockpit", "Daehan", 7.8, 7.8],
      ["Advance visor Mk.1", "Aegis", 11.05, 3.9],
      ["Aegis/Advance Mk.2", "Aegis", 11.05, 3.9],
      ["LHI cockpit", "LHI", 12.675, 3.9],
    ]);
    expect(isCockpitId("aegis")).toBe(true);
    expect(isCockpitId("frigate")).toBe(false);
    for (const cockpit of COCKPIT_LIST) {
      expect(getCockpit(cockpit.id)).toBe(cockpit);
      expect(cockpit.viewBox.x * -2).toBe(cockpit.viewBox.width);
      expect(cockpit.viewBox.y * -2).toBe(cockpit.viewBox.height);
      expect(cockpit.svg).toMatch(/^<svg\s/);
      expect(cockpit.svg).toContain('xmlns="http://www.w3.org/2000/svg"');
      const { x, y, width, height } = cockpit.viewBox;
      expect(cockpit.svg).toContain(`viewBox="${x} ${y} ${width} ${height}"`);
      expect(cockpit.svg).toMatch(/<\/svg>\s*$/);
      expect(cockpit.svg).not.toMatch(/#[a-f\d]{8}\b/i);
      const ids = [...cockpit.svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
      expect(ids.length).toBeGreaterThan(0);
      expect(ids.every((id) => id.startsWith(`cockpit-${cockpit.id}-`))).toBe(
        true,
      );
    }
  });
  it("includes the painted collar and mitered perimeter in footprints", () => {
    expect(getCockpit("daehan").footprint).toEqual({
      kind: "circle",
      radius: 4.42,
    });
    for (const id of ["aegis", "lhi"] as const) {
      const { footprint, dimensions } = getCockpit(id);
      if (footprint.kind !== "polygon") throw new Error("expected polygon");
      const xs = footprint.points.map((p) => p[0]);
      const ys = footprint.points.map((p) => p[1]);
      expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(
        dimensions.width + 0.2275,
      );
      expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(
        dimensions.length + 0.2275,
      );
    }
  });
  it("sanitizes instance IDs", () => {
    const stamp = toCockpitSvgStamp("aegis", { instanceId: "a b/#:c" });
    expect(stamp.instanceId).toMatch(/^stamp-a-b---c-\d+$/);
    expect(stamp.defs).toContain(
      `id="${stamp.instanceId}-cockpit-aegis-glass"`,
    );
  });
  it.each([NaN, Infinity, -Infinity])(
    "rejects non-finite positions: %s",
    (value) => {
      expect(() => toCockpitSvgStamp("aegis", { x: value })).toThrow(
        RangeError,
      );
      expect(() => toCockpitSvgStamp("aegis", { y: value })).toThrow(
        RangeError,
      );
    },
  );
  it("composes two stamps into a well-formed SVG with unique IDs", () => {
    const stamps = [toCockpitSvgStamp("aegis"), toCockpitSvgStamp("aegis")];
    const xml = `<svg xmlns="http://www.w3.org/2000/svg"><defs>${stamps.map((s) => s.defs).join("")}</defs>${stamps.map((s) => s.group).join("")}</svg>`;
    const result = spawnSync(
      "python3",
      [
        "-c",
        `
import sys, xml.etree.ElementTree as ET
root = ET.fromstring(sys.stdin.read())
assert root.tag == '{http://www.w3.org/2000/svg}svg'
ids = [node.attrib['id'] for node in root.iter() if 'id' in node.attrib]
assert ids and len(ids) == len(set(ids))
assert len(root.findall('{http://www.w3.org/2000/svg}g')) == 2
`,
      ],
      { input: xml, encoding: "utf8" },
    );
    expect(result.error).toBeUndefined();
    expect(result.status, result.stderr).toBe(0);
  });
  it.each(COCKPIT_IDS)("scopes and positions %s stamps", (id) => {
    const first = toCockpitSvgStamp(id, { x: 4, y: -7, instanceId: "one" });
    const second = toCockpitSvgStamp(id, { instanceId: "two" });
    expect(first.body).not.toContain("<defs");
    expect(first.body).not.toContain("<title");
    expect(first.group).toContain('transform="translate(4 -7)"');
    const ids = (defs: string) =>
      [...defs.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    const firstIds = ids(first.defs);
    const secondIds = ids(second.defs);
    expect(firstIds.length).toBeGreaterThan(0);
    expect(first.body.length).toBeGreaterThan(0);
    expect(firstIds.filter((value) => secondIds.includes(value))).toEqual([]);
    for (const stamp of [first, second]) {
      const defined = ids(stamp.defs);
      const refs = [
        ...`${stamp.defs}${stamp.body}`.matchAll(
          /url\(#([^)]+)\)|href="#([^"]+)"/g,
        ),
      ].map((m) => m[1] ?? m[2]);
      expect(refs.length).toBeGreaterThan(0);
      for (const ref of refs) expect(defined).toContain(ref);
    }
    expect(toCockpitSvgStamp(id, { instanceId: "one" }).instanceId).not.toBe(
      first.instanceId,
    );
  });
});
