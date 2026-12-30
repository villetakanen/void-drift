import css from "@void-drift/design-system/styles/facet-shade-ramps.css?raw";
import { describe, expect, it } from "vitest";
import {
  FIGHTER_MK2_CHASSIS,
  FIGHTER_MK2_DRAWING,
  FIGHTER_MK2_HULL,
} from "./fighter-mk2";

describe("Advance Fighter Mk.2 artwork", () => {
  it("keeps the export's ordered colours and canonical shade stops", () => {
    const colors = [
      ...["60", "10", "50", "10", "10", "30"].map((s) => `weapon-${s}`),
      ...[
        "20",
        "20",
        "40",
        "40",
        "10",
        "30",
        ...Array(9).fill("60"),
        ...Array(9).fill("20"),
        "40",
        "40",
        "40",
        "01",
        "50",
        "10",
        "50",
        "50",
        "30",
        "30",
      ].map((s) => `adv-mk2-${s}`),
    ];
    const { facets } = FIGHTER_MK2_DRAWING;
    expect(facets.map((f) => `${f.ramp}-${f.stop}`)).toEqual(colors);
    for (const face of facets) {
      const match = [
        ...css.matchAll(
          new RegExp(`--facet-${face.ramp}-${face.stop}\\s*:\\s*([^;]+);`, "g"),
        ),
      ];
      expect(match).toHaveLength(1);
      expect(face.color).toBe(match[0][1].trim());
    }
    expect(facets.find((f) => f.stop === "01")?.color).toBe(
      "oklch(5% 0.015 304)",
    );
  });

  it("uniformly scales and anchors the bow, wings and both spikes", () => {
    const points = FIGHTER_MK2_DRAWING.facets.flatMap((f) => f.points);
    const scale = 26 / 41.625;
    const shift = ((34.3125 + 42.25) * scale - 47.45) / 2;
    const nose = 31.2 + shift;
    const hasCad = (x: number, y: number) =>
      points.some(
        ([px, py]) =>
          Math.abs(px - (nose - (y + 34.3125) * scale)) < 1e-12 &&
          Math.abs(py - x * scale) < 1e-12,
      );
    expect(FIGHTER_MK2_DRAWING.width).toBe(13);
    expect(
      Math.max(...points.map((p) => p[1])) -
        Math.min(...points.map((p) => p[1])),
    ).toBeCloseTo(26, 12);
    expect(shift).toBeCloseTo(0.1864114114, 8);
    expect(Math.max(...points.map((p) => p[0]))).toBeCloseTo(nose, 12);
    expect(nose - Math.min(...points.map((p) => p[0]))).toBeCloseTo(
      47.82282282,
      8,
    );
    for (const [x, y] of [
      [0, -34.3125],
      [-14.25, 42.25],
      [14.25, 42.25],
      [-14.737499999999999, 29.8125],
      [20.8125, 34.3125],
    ])
      expect(hasCad(x, y)).toBe(true);
  });

  it("registers the preview mounts and both optional nose pairs", () => {
    const { mountOffsetX } = FIGHTER_MK2_HULL;
    const scale = 26 / 41.625;
    expect(FIGHTER_MK2_CHASSIS.hullMounts[0][0]).toBeCloseTo(
      3.25 + mountOffsetX,
    );
    expect(FIGHTER_MK2_CHASSIS.aftMounts[0][0]).toBeCloseTo(
      -11.05 + mountOffsetX,
    );
    const group = FIGHTER_MK2_CHASSIS.stabilizers;
    expect(group.installation).toBe("optional");
    expect(group.energy).toBe("per-pair");
    expect(group.inertiaPerMass).toBe(FIGHTER_MK2_HULL.inertiaPerMass);
    for (const [index, [x, y]] of [
      [35.5, 3.5],
      [29, 5.5],
    ].entries()) {
      const pair = group.pairs[index];
      expect(pair.x).toBeCloseTo(31.2 + (x - 48) * scale + mountOffsetX);
      expect(pair.y).toBeCloseTo(y * scale);
      expect(pair.side).toBe(1);
      expect(pair.forceYSide).toBe(-1);
    }
  });

  it("provides contact and turning data about the shifted pivot", () => {
    const points = FIGHTER_MK2_DRAWING.facets.flatMap((f) => f.points);
    const length = (34.3125 + 42.25) * (26 / 41.625);
    const shift = (length - 47.45) / 2;
    expect(FIGHTER_MK2_HULL.mountOffsetX).toBeCloseTo(shift, 12);
    expect(FIGHTER_MK2_HULL.length).toBeCloseTo(length, 12);
    expect(FIGHTER_MK2_HULL.width).toBe(26);
    expect(FIGHTER_MK2_HULL.radius).toBeCloseTo(
      Math.max(...points.map(([x, y]) => Math.hypot(x, y))),
      12,
    );
    expect(FIGHTER_MK2_HULL.radius).toBeCloseTo(31.2 + shift, 12);
    expect(FIGHTER_MK2_HULL.inertiaPerMass).toBeCloseTo(465.83716445424403, 12);
    expect(FIGHTER_MK2_HULL.inertiaPerMass).not.toBeCloseTo(
      461.2833333333333,
      4,
    );
  });
});
