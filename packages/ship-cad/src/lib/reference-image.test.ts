import { describe, expect, it } from "vitest";
import { fitReferenceImage, isReferenceImageType } from "./reference-image";

describe("reference image", () => {
  it("accepts PNG, JPEG and WebP only", () => {
    expect(isReferenceImageType("image/png")).toBe(true);
    expect(isReferenceImageType("image/jpeg")).toBe(true);
    expect(isReferenceImageType("image/webp")).toBe(true);
    expect(isReferenceImageType("image/gif")).toBe(false);
    expect(isReferenceImageType("text/plain")).toBe(false);
    expect(isReferenceImageType("")).toBe(false);
  });

  it("fits a wide image to the stage width, centred on the origin", () => {
    // 960×640 CSS px stage at 8 px per unit is 120×80 units.
    expect(fitReferenceImage(400, 100, 960, 640, 8)).toEqual({
      x: -60,
      y: -15,
      width: 120,
      height: 30,
    });
  });

  it("fits a tall image to the stage height in its own aspect ratio", () => {
    const rect = fitReferenceImage(100, 200, 960, 640, 8);
    expect(rect.height).toBe(80);
    expect(rect.width).toBe(40);
    expect(rect.x).toBe(-20);
    expect(rect.y).toBe(-40);
  });

  it("scales a small image up to fill the stage", () => {
    expect(fitReferenceImage(12, 8, 960, 640, 8)).toEqual({
      x: -60,
      y: -40,
      width: 120,
      height: 80,
    });
  });

  it("rejects images without a size", () => {
    expect(() => fitReferenceImage(0, 100, 960, 640, 8)).toThrow();
  });
});
