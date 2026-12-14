import { describe, expect, it } from "vitest";
import { assessPlaySpace } from "./play-space";

describe("play space recovery guidance", () => {
  it.each([
    [768, 1024, "Rotate or resize to continue."],
    [1200, 600, "Increase the available height or use a larger screen."],
    [960, 720, "Widen the available space to continue."],
    [1024, 769, "Widen the available space to continue."],
    [932, 430, "Enlarge the available space or use a larger screen."],
  ])("guides recovery from %s by %s", (width, height, guidance) => {
    expect(assessPlaySpace(width, height)).toEqual({
      width,
      height,
      suitable: false,
      guidance,
    });
  });

  it("recognizes suitable space", () => {
    expect(assessPlaySpace(1024, 768).suitable).toBe(true);
  });
});
