import { describe, expect, it } from "vitest";
import {
  isReferenceImageType,
  referenceImageFileType,
  referenceImageRect,
} from "./reference-image";

describe("reference image", () => {
  it("accepts supported image types and falls back to extensions only for missing MIME", () => {
    expect(isReferenceImageType("image/png")).toBe(true);
    expect(isReferenceImageType("image/jpeg")).toBe(true);
    expect(isReferenceImageType("image/webp")).toBe(true);
    expect(isReferenceImageType("image/svg+xml")).toBe(true);
    expect(referenceImageFileType({ name: "art.SVG", type: "" })).toBe(
      "image/svg+xml",
    );
    expect(
      referenceImageFileType({ name: "art.svg", type: "text/plain" }),
    ).toBeNull();
    expect(referenceImageFileType({ name: "art.gif", type: "" })).toBeNull();
    expect(isReferenceImageType("image/gif")).toBe(false);
    expect(isReferenceImageType("text/plain")).toBe(false);
    expect(isReferenceImageType("")).toBe(false);
  });

  it("rejects prototype keys and names without a dotted suffix", () => {
    for (const type of ["", "application/octet-stream"]) {
      for (const name of ["art.constructor", "art.__proto__", "svg", "art."]) {
        expect(referenceImageFileType({ name, type })).toBeNull();
      }
      expect(referenceImageFileType({ name: "art.SVG", type })).toBe(
        "image/svg+xml",
      );
    }
  });

  it("centres source pixels on the CAD origin at one unit per pixel", () => {
    expect(referenceImageRect(100, 50)).toEqual({
      x: -50,
      y: -25,
      width: 100,
      height: 50,
    });
  });

  it("rejects images without a size", () => {
    expect(() => referenceImageRect(0, 100)).toThrow();
  });
});
