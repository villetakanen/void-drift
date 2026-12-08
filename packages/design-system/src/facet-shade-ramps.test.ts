import css from "@void-drift/design-system/styles/facet-shade-ramps.css?raw";
import { describe, expect, it } from "vitest";
import {
  FACET_RAMPS,
  type FacetRamp,
  type FacetStop,
  facetRampColor,
  LEGACY_SHIP_SHADES,
} from "./canvas/facet-shades";
import {
  parseAllFacetShadeRamps,
  parseFacetShadeRamps,
} from "./facet-shade-ramps";

const replaceShip40 = (value: string) =>
  css.replace(/(--facet-ship-40\s*:\s*)[^;]+/, `$1${value}`);

describe("authored facet ramps", () => {
  it("exposes shared ramps in order and exact legacy shades", () => {
    expect(parseFacetShadeRamps(css).map(({ id }) => id)).toEqual([
      "ship",
      "weapon",
      "equipment",
      "adv-mk2",
      "chrome",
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
  it("exposes the exact Chrome literals through the parser and Canvas API", () => {
    const chrome = parseFacetShadeRamps(css).find(({ id }) => id === "chrome");
    expect(chrome?.label).toBe("Chrome");
    expect(chrome?.shades.map(({ value }) => value)).toEqual([
      "oklch(8% 0.020 290)",
      "oklch(17% 0.030 282)",
      "oklch(26% 0.038 274)",
      "oklch(35% 0.040 266)",
      "oklch(44% 0.036 258)",
      "oklch(53% 0.028 250)",
      "oklch(62% 0.016 240)",
      "oklch(71% 0.012 70)",
      "oklch(80% 0.045 60)",
      "oklch(88% 0.074 55)",
      "oklch(98% 0.030 80)",
    ]);
    expect(
      chrome?.shades.map(({ label, name, value }) => [
        name,
        facetRampColor("chrome", label),
        value,
      ]),
    ).toEqual(
      chrome?.shades.map(({ label, value }) => [
        `--facet-chrome-${label}`,
        value,
        value,
      ]),
    );
    expect(parseAllFacetShadeRamps(css).map(({ id }) => id)).toEqual([
      "ship",
      "weapon",
      "equipment",
      "adv-mk2",
      "chrome",
      "legacy-ship",
    ]);
  });

  it("accepts original four-ramp input with or without legacy", () => {
    const original = css.replace(/\s*--facet-chrome-[^;]+;/g, "");
    const withoutLegacy = original.replace(
      /\s*--facet-legacy-ship-[^;]+;/g,
      "",
    );
    expect(parseFacetShadeRamps(original)).toEqual(
      parseFacetShadeRamps(withoutLegacy),
    );
    expect(parseFacetShadeRamps(original).map(({ id }) => id)).toEqual([
      "ship",
      "weapon",
      "equipment",
      "adv-mk2",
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

describe("Canvas facet ramps", () => {
  it("derives every authored ramp and resolves stops to authored values", () => {
    expect(Object.keys(FACET_RAMPS).sort()).toEqual(
      [
        "adv-mk2",
        "chrome",
        "equipment",
        "legacy-ship",
        "ship",
        "weapon",
      ].sort(),
    );
    expect(facetRampColor("weapon", "01")).toBe("lch(7.5% 4.0 258.0)");
    expect(facetRampColor("adv-mk2", "95")).toBe("oklch(95% 0.032 98)");
  });

  it("throws on an unknown ramp or stop", () => {
    expect(() => facetRampColor("nope" as FacetRamp, "01")).toThrow();
    expect(() => facetRampColor("weapon", "99" as FacetStop)).toThrow();
  });
});
