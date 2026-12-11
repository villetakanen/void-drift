import { describe, expect, it } from "vitest";
import { isReferenceImageType, referenceImageRect } from "./reference-image";

describe("reference image", () => {
  it("accepts PNG, JPEG and WebP only", () => {
    expect(isReferenceImageType("image/png")).toBe(true);
    expect(isReferenceImageType("image/jpeg")).toBe(true);
    expect(isReferenceImageType("image/webp")).toBe(true);
    expect(isReferenceImageType("image/gif")).toBe(false);
    expect(isReferenceImageType("text/plain")).toBe(false);
    expect(isReferenceImageType("")).toBe(false);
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
