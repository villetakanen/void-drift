import { describe, expect, it } from "vitest";
import { projection } from "./scene";

describe("FX instrument projection", () => {
  it.each([
    [1280, 720, 10],
    [1280, 720, 400],
    [1920, 1080, 400],
    [1280, 300, 400],
  ])(
    "fits the fixtures and contact effect at %i × %i with gap %i",
    (width, height, gap) => {
      const { centre, scale } = projection(width, height, gap, "Fit", "Ball");
      expect((centre + 35) * scale).toBeLessThanOrEqual(width / 2);
      expect((gap + 90 - centre) * scale).toBeLessThanOrEqual(width / 2 - 296);
      expect(90 * scale).toBeLessThanOrEqual(height / 2);
    },
  );
  it("keeps explicit flight scale and focus independent of size", () => {
    expect(projection(1280, 720, 400, 2, "Ball")).toEqual(
      projection(1920, 1080, 400, 2, "Ball"),
    );
  });
});
