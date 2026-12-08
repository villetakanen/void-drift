import css from "@void-drift/design-system/styles/facet-shade-ramps.css?raw";
import { describe, expect, it } from "vitest";
import {
  FACET_RAMPS,
  type FacetRamp,
  LEGACY_SHIP_SHADES,
} from "./canvas/facet-shades";
import {
  parseAllFacetShadeRamps,
  parseFacetShadeRamps,
} from "./facet-shade-ramps";

const replaceShip40 = (value: string) =>
  css.replace(/(--facet-ship-40\s*:\s*)[^;]+/, `$1${value}`);

describe("authored facet ramps", () => {
  it("keeps the original four-ramp contract and exposes exact legacy shades", () => {
    expect(parseFacetShadeRamps(css).map(({ id }) => id)).toEqual([
      "ship",
      "weapon",
      "equipment",
      "adv-mk2",
    ]);
    expect(
      parseAllFacetShadeRamps(css)
        .at(-1)
        ?.shades.map(({ value }) => value),
    ).toEqual([
      "#264d6b",
      "#264d6b",
      "#365d79",
      "#365d79",
      "#437e99",
      "#437e99",
      "#6193a9",
      "#6193a9",
      "#83c7d0",
      "#83c7d0",
      "#c8f4f0",
    ]);
    expect(
      ["95", "70", "30", "01", "10", "50"].map(
        (stop) => LEGACY_SHIP_SHADES[stop as keyof typeof LEGACY_SHIP_SHADES],
      ),
    ).toEqual([
      "#c8f4f0",
      "#83c7d0",
      "#437e99",
      "#264d6b",
      "#365d79",
      "#6193a9",
    ]);
  });
  it("mirrors every legacy CSS shade in the Canvas API", () => {
    const legacy = parseAllFacetShadeRamps(css).find(
      ({ id }) => id === "legacy-ship",
    );
    expect(legacy).toBeDefined();
    expect(
      Object.fromEntries(
        legacy?.shades.map(({ label, value }) => [label, value]) ?? [],
      ),
    ).toEqual(LEGACY_SHIP_SHADES);
  });

  it("preserves standalone literals exactly, including multiline values", () => {
    for (const value of [
      "lch(61.25%\n  23.8 222.5)",
      "#AbC",
      "rebeccapurple",
      "color(display-p3 1 0.5 0)",
    ]) {
      expect(
        parseFacetShadeRamps(replaceShip40(value))[0].shades[5].value,
      ).toBe(value);
    }
  });

  it.each([
    "var(--other)",
    "env(color)",
    "currentColor",
    "CanvasText",
    "inherit",
    "lch(from red l c h)",
    "lch(50% var(--chroma) 20)",
    "url(#paint)",
  ])("rejects stylesheet-dependent or nonliteral fill %s", (value) => {
    expect(() => parseFacetShadeRamps(replaceShip40(value))).toThrow(
      /standalone color literal/,
    );
  });

  it("accepts a final declaration without a semicolon", () => {
    const withoutFinalSemicolon = css.replace(/(;)(\s*})\s*$/, "$2");
    expect(withoutFinalSemicolon).not.toBe(css);
    expect(parseFacetShadeRamps(withoutFinalSemicolon)).toEqual(
      parseFacetShadeRamps(css),
    );
  });

  it("rejects missing and duplicate token declarations", () => {
    expect(() =>
      parseFacetShadeRamps(css.replace(/\s*--facet-ship-40:[^;]+;/, "")),
    ).toThrow();
    expect(() =>
      parseFacetShadeRamps(css.replace(/(--facet-ship-40:[^;]+;)/, "$1\n$1")),
    ).toThrow();
  });
});

describe("Canvas facet ramp mirror", () => {
  const authored = parseAllFacetShadeRamps(css);
  for (const id of Object.keys(FACET_RAMPS) as FacetRamp[]) {
    it(`matches the authored ${id} ramp at every stop`, () => {
      const ramp = authored.find((entry) => entry.id === id);
      expect(ramp).toBeDefined();
      const mirror: Record<string, string> = FACET_RAMPS[id];
      // Integer-like keys reorder in objects, so compare sorted.
      expect(Object.keys(mirror).sort()).toEqual(
        ramp?.shades.map(({ label }) => label).sort(),
      );
      for (const { label, value } of ramp?.shades ?? [])
        expect(mirror[label]).toBe(value);
    });
  }
});
