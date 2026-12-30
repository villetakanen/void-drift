import { facetRampColor } from "@void-drift/design-system/canvas";
import css from "@void-drift/design-system/styles/facet-shade-ramps.css?raw";
import { describe, expect, it } from "vitest";
import {
  CORVETTE_MK1_CHASSIS as chassis,
  CORVETTE_MK1_DRAWING as drawing,
  CORVETTE_MK1_HULL as hull,
  CORVETTE_MK1_MOUNTS as mounts,
  CORVETTE_MK1_STABILIZERS as stabilizers,
} from "./corvette-mk1";
import { PhysicalMountSchema } from "./physical";
import { StabilizerGroupSchema } from "./stabilizers";

describe("Corvette Mk.1", () => {
  it("uses canonical paint-order facet colors", () => {
    expect(drawing.facets.map((f) => `${f.ramp}-${f.stop}`)).toEqual([
      "adv-mk2-50",
      "adv-mk2-20",
      "adv-mk2-20",
      "adv-mk2-40",
      "adv-mk2-20",
      "adv-mk2-50",
      "adv-mk2-30",
      "weapon-60",
      "weapon-10",
      "adv-mk2-50",
      "adv-mk2-50",
      "adv-mk2-20",
      "adv-mk2-20",
      "adv-mk2-40",
      "adv-mk2-40",
      "adv-mk2-30",
      "adv-mk2-10",
      "weapon-50",
      "weapon-10",
      "weapon-10",
      "weapon-30",
      "adv-mk2-20",
      "adv-mk2-20",
      "adv-mk2-40",
      "adv-mk2-40",
      "adv-mk2-50",
      "adv-mk2-30",
      "adv-mk2-10",
      "adv-mk2-30",
      "adv-mk2-60",
      "adv-mk2-30",
      "adv-mk2-60",
      "adv-mk2-30",
      "adv-mk2-40",
      "adv-mk2-40",
      "adv-mk2-60",
      "adv-mk2-60",
      "adv-mk2-60",
      "adv-mk2-60",
      "adv-mk2-60",
      "adv-mk2-20",
      "adv-mk2-20",
      "adv-mk2-20",
      "adv-mk2-20",
      "adv-mk2-20",
      "adv-mk2-50",
      "adv-mk2-20",
      "adv-mk2-50",
      "adv-mk2-10",
      "adv-mk2-50",
      "adv-mk2-20",
    ]);
    for (const face of drawing.facets) {
      const matches = [
        ...css.matchAll(
          new RegExp(`--facet-${face.ramp}-${face.stop}\\s*:\\s*([^;]+);`, "g"),
        ),
      ];
      expect(matches).toHaveLength(1);
      expect(face.color).toBe(matches[0][1].trim());
    }
    expect(new Set(drawing.facets.map((f) => f.ramp))).toEqual(
      new Set(["weapon", "adv-mk2"]),
    );
  });
  it("registers the hull and cockpit around the pivot", () => {
    const points = drawing.facets.flatMap((f) => f.points);
    expect(Math.min(...points.map((p) => p[0]))).toBe(-27.4625);
    expect(Math.max(...points.map((p) => p[0]))).toBe(32.6625);
    expect(Math.min(...points.map((p) => p[1]))).toBe(-17.0625);
    expect(Math.max(...points.map((p) => p[1]))).toBe(17.0625);
    expect(drawing.cockpit).toEqual({ x: 16.4125, y: 0 });
    expect(hull.length).toBe(60.125);
    expect(hull.width).toBe(34.125);
    expect(hull.radius).toBeCloseTo(
      Math.max(...points.map(([x, y]) => Math.hypot(x, y))),
      12,
    );
    expect(hull.inertiaPerMass).toBeCloseTo(623.1604166666667, 12);
  });
  it("defines all physical mount pairs", () => {
    expect(mounts).toHaveLength(10);
    const expected = [
      [[-4.875, -11.7], 42, ["engine"], "beneath"],
      [[-12.35, -10.075], 26, ["engine"], "above"],
      [[26.325, -4.55], 0, ["weapon", "support"], "beneath"],
      [[0.975, -9.75], 0, ["weapon", "support"], "above"],
      [[-6.825, -4.225], 0, ["engine", "weapon", "support"], "above"],
    ] as const;
    expect(new Set(mounts.map((m) => m.id)).size).toBe(10);
    for (const [i, [position, angle, accepts, layer]] of expected.entries()) {
      const port = mounts[2 * i],
        starboard = mounts[2 * i + 1];
      for (const m of [port, starboard]) {
        expect(PhysicalMountSchema.safeParse(m).success).toBe(true);
        expect(m.accepts).toEqual(accepts);
        expect(m.layer).toBe(layer);
        expect(m.required).toBe(false);
      }
      expect(port.position).toEqual(position);
      expect(starboard.position).toEqual([position[0], -position[1]]);
      expect(port.angle).toBeCloseTo((angle * Math.PI) / 180);
      expect(starboard.angle).toBeCloseTo((-angle * Math.PI) / 180);
    }
  });
  it("defines three optional stabilizer pairs", () => {
    expect(StabilizerGroupSchema.safeParse(stabilizers).success).toBe(true);
    expect(stabilizers.installation).toBe("optional");
    expect(stabilizers.energy).toBe("per-pair");
    expect(stabilizers.inertiaPerMass).toBe(hull.inertiaPerMass);
    expect(stabilizers.pairs.map(({ x, y }) => [x, y])).toEqual([
      [24.7, 3.25],
      [20.8, 4.55],
      [11.375, 6.175],
    ]);
    for (const p of stabilizers.pairs) {
      expect(p.fx).toBeCloseTo(-Math.cos((73 * Math.PI) / 180));
      expect(p.fy).toBeCloseTo(Math.sin((73 * Math.PI) / 180));
      expect(p.side).toBe(1);
      expect(p.forceYSide).toBe(-1);
    }
  });
  it("bakes positioned chrome outlines", () => {
    expect(drawing.markings).toHaveLength(2);
    expect(drawing.markings.map((m) => m.color)).toEqual([
      facetRampColor("chrome", "80"),
      facetRampColor("chrome", "40"),
    ]);
    expect(drawing.markings[0].y).toBe(-2.99);
    expect(drawing.markings[1].y).toBe(2.99);
    expect(drawing.markings[0].angle).toBe((197 * Math.PI) / 180);
    expect(drawing.markings[1].angle).toBe((-16 * Math.PI) / 180);
    for (const marking of drawing.markings) {
      expect(marking.path.length).toBeGreaterThan(100);
      expect(marking.x).toBeCloseTo(19.7275);
      expect(marking.scale).toBeGreaterThan(0);
    }
  });
  it("provides chassis and link parameters", () => {
    expect(chassis).toMatchObject({
      mass: 127,
      baseSpeed: 312,
      hullMultiplier: 1.1,
      baseCapacity: 140,
      baseSolar: 1,
      lifeSupportDrain: 0.72,
      maxTurn: 180,
      turnResponse: 2.5,
      length: 60.125,
      width: 34.125,
      contactRadius: 32.6625,
      slotLinkLines: {
        "side-1-starboard": -10.075,
        "side-2-starboard": -17.55,
      },
    });
    expect(chassis.mounts).toBe(mounts);
    expect(chassis.stabilizers).toBe(stabilizers);
  });
});
