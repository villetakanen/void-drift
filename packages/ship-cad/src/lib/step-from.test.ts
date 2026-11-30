import { describe, expect, it } from "vitest";
import { digitsFor, isOffStep, stepFrom } from "./step-from";

describe("stepFrom", () => {
  it("moves an off-step value to the next step in the direction", () => {
    expect(stepFrom(3.12, 0.5, 1)).toBe(3.5);
    expect(stepFrom(3.12, 0.5, -1)).toBe(3);
    expect(stepFrom(-3.12, 0.5, 1)).toBe(-3);
    expect(stepFrom(-3.12, 0.5, -1)).toBe(-3.5);
  });
  it("moves an on-step value by one step", () => {
    expect(stepFrom(3, 0.5, 1)).toBe(3.5);
    expect(stepFrom(3, 0.5, -1)).toBe(2.5);
    expect(stepFrom(0.5, 0.5, -1)).toBe(0);
  });
  it("never returns -0", () => {
    expect(Object.is(stepFrom(-0.2, 0.5, 1), 0)).toBe(true);
  });
});

describe("isOffStep and digitsFor", () => {
  it("tells on-step from off-step values", () => {
    expect(isOffStep(2.5, 0.5)).toBe(false);
    expect(isOffStep(0, 0.5)).toBe(false);
    expect(isOffStep(3.12, 0.5)).toBe(true);
  });
  it("uses two digits only off the step", () => {
    expect(digitsFor(3.12, 0.5, 1)).toBe(2);
    expect(digitsFor(3, 0.5, 1)).toBe(1);
  });
});
