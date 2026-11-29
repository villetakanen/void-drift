import { describe, expect, it } from "vitest";
import {
  commitNumberDraft,
  formatNumberValue,
  stepNumberDraft,
  stepNumberValue,
} from "./number-field";

describe("number display", () => {
  it("retains meaningful decimals and minimum precision", () => {
    expect(formatNumberValue(14)).toBe("14.0");
    expect(formatNumberValue(14.5)).toBe("14.5");
    expect(formatNumberValue(10.25)).toBe("10.25");
    expect(formatNumberValue(10.256)).toBe("10.26");
    expect(formatNumberValue(-0.001)).toBe("0.0");
    expect(formatNumberValue(1.2, 3)).toBe("1.200");
    expect(formatNumberValue(1, 0)).toBe("1");
  });
});

const options = { min: -12, max: 12, step: 0.5 };
describe("numeric drafts", () => {
  it("commits and clamps finite values", () => {
    expect(commitNumberDraft("2.25", 1, options)).toBe(2.25);
    expect(commitNumberDraft("99", 1, options)).toBe(12);
    expect(commitNumberDraft("-99", 1, options)).toBe(-12);
    expect(commitNumberDraft("-0", 1, options)).toBe(0);
  });
  it("snaps when requested and steps within bounds", () => {
    expect(commitNumberDraft("2.3", 1, { ...options, snapToStep: true })).toBe(
      2.5,
    );
    expect(stepNumberValue(12, 1, options)).toBe(12);
    expect(stepNumberValue(0, -1, options)).toBe(-0.5);
  });
  it("steps from a dirty draft, or the exact current value when clean or invalid", () => {
    expect(stepNumberDraft("10", true, 3, 1, options)).toBe(10.5);
    expect(
      stepNumberDraft("2.3", true, 3, 1, { ...options, snapToStep: true }),
    ).toBe(3);
    expect(stepNumberDraft("", true, 3, -1, options)).toBe(2.5);
    expect(stepNumberDraft("2.3", false, 3.25, 1, options)).toBe(3.75);
    expect(stepNumberDraft("99", true, 3, 1, options)).toBe(12);
  });
  it.each(["", "  ", "abc", Number.NaN, "Infinity"])(
    "reverts invalid %s",
    (draft) => {
      expect(commitNumberDraft(draft, 3, options)).toBe(3);
    },
  );
});
