import { describe, expect, it } from "vitest";
import {
  boundedStepFrom,
  digitsFor,
  dragFrom,
  isOffStep,
  stepFrom,
} from "./step-from";

it("steps inward but not outward from restored off-range values", () => {
  expect(boundedStepFrom(97, 5, 1, 5, 95)).toBeNull();
  expect(boundedStepFrom(97, 5, -1, 5, 95)).toBe(95);
  expect(boundedStepFrom(3, 5, -1, 5, 95)).toBeNull();
  expect(boundedStepFrom(3, 5, 1, 5, 95)).toBe(5);
});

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

describe("dragFrom", () => {
  it("takes the first drag step to the next step in the pointer's direction", () => {
    // The native input offers 3, the step nearest the knob, as the drag begins.
    expect(dragFrom(3.12, 0.5, 3, 1)).toBe(3.5);
    expect(dragFrom(3.12, 0.5, 3, -1)).toBe(3);
    expect(dragFrom(3.12, 0.5, 3.5, -1)).toBe(3);
    // Further along, the value offered stands.
    expect(dragFrom(3.12, 0.5, 5, 40)).toBe(5);
    expect(dragFrom(3.12, 0.5, 1.5, -40)).toBe(1.5);
  });
  it("changes nothing on a press at the knob, and takes a track click", () => {
    expect(dragFrom(3.12, 0.5, 3, 0)).toBeNull();
    expect(dragFrom(3.12, 0.5, 9, 0)).toBe(9);
  });
  it("leaves a drag from an on-step value as offered", () => {
    expect(dragFrom(3, 0.5, 3, 0)).toBe(3);
    expect(dragFrom(3, 0.5, 2.5, 5)).toBe(2.5);
  });
});
