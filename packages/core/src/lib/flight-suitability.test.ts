import { describe, expect, it } from "vitest";
import { isFlightSuitable, MIN_FLIGHT_ASPECT } from "./flight-suitability";

describe("flight suitability", () => {
  it.each([
    [1024, 640, true],
    [1023, 640, false],
    [1023.999, 640, false],
    [1024, 639, false],
    [1024, 639.999, false],
    [1024, 767, true],
    [1024, 768, true],
    [1024, 768.001, false],
    [1024, 769, false],
    [932, 430, false],
    [768, 1024, false],
    [1440, 900, true],
    [960, 720, false],
    [0, 0, false],
    [Number.NaN, 768, false],
  ])("assesses %s by %s as %s", (width, height, expected) => {
    expect(isFlightSuitable(width, height)).toBe(expected);
  });

  it("exports the minimum aspect ratio", () => {
    expect(MIN_FLIGHT_ASPECT).toBe(4 / 3);
  });
});
