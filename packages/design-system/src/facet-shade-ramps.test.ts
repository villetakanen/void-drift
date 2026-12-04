import css from "@void-drift/design-system/styles/facet-shade-ramps.css?raw";
import { describe, expect, it } from "vitest";
import { parseFacetShadeRamps } from "./facet-shade-ramps";

const replaceShip40 = (value: string) =>
  css.replace(/(--facet-ship-40\s*:\s*)[^;]+/, `$1${value}`);

describe("authored facet ramps", () => {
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
