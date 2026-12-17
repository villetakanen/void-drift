import { HABITABLE_RADIUS, MERCURIAL_ROCK_RADIUS } from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import { PlanetInspectorDocumentSchema } from "./config";

describe("Planet Inspector documents", () => {
  it("uses production family defaults and rejects radii outside their ranges", () => {
    for (const name of ["mercurial", "outer-mercurial", "habitable"] as const) {
      const range =
        name === "habitable" ? HABITABLE_RADIUS : MERCURIAL_ROCK_RADIUS;
      const parsed = PlanetInspectorDocumentSchema.parse({
        planet: { kind: "family", name },
      });
      expect(parsed.planet.kind === "family" && parsed.planet.radius).toBe(
        name === "habitable"
          ? HABITABLE_RADIUS.reference
          : MERCURIAL_ROCK_RADIUS.practice,
      );
      for (const radius of [range.min - 0.1, range.max + 0.1, Infinity]) {
        expect(
          PlanetInspectorDocumentSchema.safeParse({
            planet: { kind: "family", name, radius },
          }).success,
        ).toBe(false);
      }
      for (const radius of [range.min, range.max]) {
        expect(
          PlanetInspectorDocumentSchema.safeParse({
            planet: { kind: "family", name, radius },
          }).success,
        ).toBe(true);
      }
    }
  });

  it("rejects unsupported names, materials and unknown keys", () => {
    for (const planet of [
      { kind: "named", name: "unknown" },
      { kind: "family", name: "habitable", ground: "unknown" },
      { kind: "family", name: "habitable", clouds: "unknown" },
      { kind: "family", name: "mercurial", extra: true },
    ])
      expect(PlanetInspectorDocumentSchema.safeParse({ planet }).success).toBe(
        false,
      );
  });
});
