import { ionStrength, STABILIZER_STRENGTH } from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import { ionFamilyStrength } from "./ion-family";

describe("ship sound ion family", () => {
  it("uses catalog strength for engines and the built-in stabilizers", () => {
    expect(ionFamilyStrength("stabilizers")).toBe(STABILIZER_STRENGTH);
    for (const part of ["service-ion", "ion", "heavy-ion"]) {
      expect(ionFamilyStrength(part)).toBe(ionStrength(part));
      expect(ionFamilyStrength(part)).toBeGreaterThan(0);
    }
    expect(ionFamilyStrength("stabilizers")).toBeLessThan(
      ionFamilyStrength("service-ion"),
    );
    expect(ionFamilyStrength("service-ion")).toBeLessThan(
      ionFamilyStrength("ion"),
    );
    expect(ionFamilyStrength("ion")).toBeLessThan(
      ionFamilyStrength("heavy-ion"),
    );
  });

  it("excludes unrelated parts", () => {
    for (const part of ["plasma", "fusion", "light-ion-cannon", "unknown"]) {
      expect(ionFamilyStrength(part)).toBe(0);
    }
  });
});
