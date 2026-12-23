import { describe, expect, it } from "vitest";
import { rowsFromDeclarations } from "./token-declarations.mjs";

const references = [{ token: "--size", description: "Size." }];

describe("documentation token declarations", () => {
  it("updates every guide from a changed declaration", () => {
    const css =
      "--size: 4px;\n--alias: var(--size);\n--multi:\n  calc(1rem +\n    2px);";
    const updated = css.replace("4px", "8px");
    for (const guide of ["command-bar", "side-sheet-list", "token-table"]) {
      expect(rowsFromDeclarations(css, guide, references)[0].value).toBe("4px");
      expect(rowsFromDeclarations(updated, guide, references)[0].value).toBe(
        "8px",
      );
    }
    expect(
      rowsFromDeclarations(css, "fixture", [
        { token: "--alias", description: "Alias" },
        { token: "--multi", description: "Multiple lines" },
      ]).map((row: { value: string }) => row.value),
    ).toEqual(["var(--size)", "calc(1rem +\n    2px)"]);
  });

  it("identifies a missing declaration and guide", () => {
    expect(() =>
      rowsFromDeclarations("/*\n--size: 4px;\n*/", "my-guide", references),
    ).toThrow("my-guide: missing token declaration --size");
  });

  it("reads inline declarations without treating comments or strings as declarations", () => {
    const css = `:root { --size: 4px; --other: var(--size); --text: "a; --fake: 9px; \\"quoted\\""; /* --hidden: 2px; */ }
      .example { content: "; --fake: 9px;"; }`;
    expect(
      rowsFromDeclarations(css, "inline", [
        { token: "--size", description: "Size" },
        { token: "--other", description: "Alias" },
        { token: "--text", description: "String" },
      ]).map((row: { value: string }) => row.value),
    ).toEqual(["4px", "var(--size)", '"a; --fake: 9px; \\"quoted\\""']);
    expect(() =>
      rowsFromDeclarations(css, "inline", [
        { token: "--fake", description: "" },
      ]),
    ).toThrow("inline: missing token declaration --fake");
  });
});
