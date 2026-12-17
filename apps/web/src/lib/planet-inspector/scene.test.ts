import { starReferenceRadius } from "@void-drift/core";
import {
  type FlightLayerContexts,
  MERCURIAL_ROCK_RADIUS,
} from "@void-drift/mode-a";
import { assert, expect, it } from "vitest";
import { PlanetInspectorDocumentSchema } from "./config";
import { PlanetInspectorScene } from "./scene";

function layers(): FlightLayerContexts {
  const context = () => {
    const ctx = {
      canvas: { width: 1280, height: 720, getContext: () => ctx },
    };
    return ctx as unknown as CanvasRenderingContext2D;
  };
  return { world: context(), fx: context(), lfx: context() };
}

it.each(["mercurial", "outer-mercurial"] as const)(
  "stages the %s orbit using the G7 reference radius and actual fields",
  (name) => {
    const scene = new PlanetInspectorScene(
      layers(),
      PlanetInspectorDocumentSchema.parse({ planet: { kind: "family", name } }),
      () => {},
    );
    try {
      for (const radius of [
        MERCURIAL_ROCK_RADIUS.min,
        MERCURIAL_ROCK_RADIUS.max,
      ]) {
        scene.setRadius(radius);
        const star = scene.sim.star;
        assert.isDefined(star.damageField);
        assert.isDefined(star.collectionField);
        const min = star.damageField.reach + radius + 1;
        const max = star.collectionField.reach - radius - 1;
        expect(starReferenceRadius(star)).toBeCloseTo(70);
        expect(scene.planet.orbitRadius).toBeCloseTo(
          Math.max(min, Math.min(max, 258)),
        );
        expect(scene.planet.orbitSpeed * scene.planet.orbitRadius).toBeCloseTo(
          4,
        );
      }
    } finally {
      scene.dispose();
    }
  },
);
