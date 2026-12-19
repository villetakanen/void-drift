import { ionStrength, STABILIZER_STRENGTH } from "@void-drift/mode-a";

/** Strength relative to the light ion, including the built-in correction jets. */
export function ionFamilyStrength(part: string): number {
  return part === "stabilizers" ? STABILIZER_STRENGTH : ionStrength(part);
}
