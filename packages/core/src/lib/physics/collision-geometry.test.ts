import { describe, expect, it } from "vitest";
import {
  closestSurface,
  surfaceClearance,
  sweepContact,
} from "./collision-geometry";

const pose = (x: number, y: number, rotation = 0) => ({ x, y, rotation });
const circle = { radius: 1 };
const bar = {
  radius: Math.sqrt(5),
  pieces: [
    [
      [-2, -1],
      [2, -1],
      [2, 1],
      [-2, 1],
    ],
  ],
} as const;

describe("collision geometry", () => {
  it("measures actual clearance between rotated compound material", () => {
    const compound = {
      radius: 5,
      pieces: [
        bar.pieces[0],
        bar.pieces[0].map(([x, y]) => [x + 3, y] as const),
      ],
    };
    expect(
      surfaceClearance(compound, pose(0, 0, Math.PI / 2), circle, pose(0, 9)),
    ).toBeCloseTo(3);
    expect(
      surfaceClearance(circle, pose(0, 9), compound, pose(0, 0, Math.PI / 2)),
    ).toBeCloseTo(3);
    expect(
      surfaceClearance(
        bar,
        pose(0, 0, Math.PI / 2),
        bar,
        pose(0, 9, Math.PI / 2),
      ),
    ).toBeCloseTo(5);
    expect(surfaceClearance(circle, pose(0, 0), circle, pose(7, 0))).toBe(5);
  });
  it("returns zero for touching, overlap and containment", () => {
    expect(surfaceClearance(bar, pose(0, 0), circle, pose(3, 0))).toBe(0);
    expect(surfaceClearance(bar, pose(0, 0), circle, pose(0, 0))).toBe(0);
    expect(surfaceClearance(bar, pose(0, 0), bar, pose(1, 0))).toBe(0);
    expect(surfaceClearance(circle, pose(0, 0), circle, pose(1, 0))).toBe(0);
  });
  it("finds contact between moving circles", () => {
    const hit = sweepContact(
      circle,
      pose(-5, 0),
      pose(5, 0),
      circle,
      pose(0, 0),
      pose(0, 0),
    );
    expect(hit?.t).toBeCloseTo(0.3);
    expect(hit?.nx).toBeCloseTo(1);
    expect(hit?.x).toBeCloseTo(-1);
  });
  it("reports initial overlap and rejects a passing near miss", () => {
    expect(
      sweepContact(
        circle,
        pose(0, 0),
        pose(0, 0),
        circle,
        pose(1, 0),
        pose(1, 0),
      )?.depth,
    ).toBeCloseTo(1);
    expect(
      sweepContact(
        circle,
        pose(-5, 3),
        pose(5, 3),
        circle,
        pose(0, 0),
        pose(0, 0),
      ),
    ).toBeUndefined();
  });
  it("detects a rotating wing against a circle", () => {
    expect(
      sweepContact(
        bar,
        pose(0, 0),
        pose(0, 0, Math.PI / 2),
        circle,
        pose(0, 2.8),
        pose(0, 2.8),
      )?.t,
    ).toBeGreaterThan(0);
  });
  it("detects an offset piece sweeping through a circle during rotation", () => {
    const offset = {
      radius: 5,
      pieces: [
        [
          [3, -0.5],
          [4, -0.5],
          [4, 0.5],
          [3, 0.5],
        ],
      ],
    } as const;
    expect(
      sweepContact(
        offset,
        pose(0, 0),
        pose(0, 0, Math.PI),
        circle,
        pose(0, 3.5),
        pose(0, 3.5),
      )?.t,
    ).toBeGreaterThan(0);
  });
  it("retains contact during a close parallel pass", () => {
    expect(
      sweepContact(
        bar,
        pose(-10, 0),
        pose(10, 0),
        circle,
        pose(-10, 1.99),
        pose(10, 1.99),
      ),
    ).toBeDefined();
  });
  it("finds grazing and places the contact on a long face", () => {
    const grazing = sweepContact(
      circle,
      pose(-5, 2),
      pose(5, 2),
      circle,
      pose(0, 0),
      pose(0, 0),
    );
    expect(grazing?.t).toBeCloseTo(0.5);
    const hit = sweepContact(
      circle,
      pose(1.5, 4),
      pose(1.5, 0),
      bar,
      pose(0, 0),
      pose(0, 0),
    );
    expect(hit?.x).toBeCloseTo(1.5);
    expect(hit?.y).toBeCloseTo(1);
  });
  it("keeps the first piece when several pieces overlap at the start", () => {
    const compound = {
      radius: bar.radius,
      pieces: [bar.pieces[0], bar.pieces[0]],
    };
    expect(
      sweepContact(
        compound,
        pose(0, 0),
        pose(0, 0),
        circle,
        pose(0, 1.5),
        pose(0, 1.5),
      ),
    ).toEqual(
      sweepContact(
        bar,
        pose(0, 0),
        pose(0, 0),
        circle,
        pose(0, 1.5),
        pose(0, 1.5),
      ),
    );
  });
  it("returns the closest point or zero inside the material", () => {
    expect(closestSurface(bar, pose(0, 0), 0, 0).distance).toBe(0);
    expect(closestSurface(bar, pose(0, 0), 3, 0)).toEqual({
      x: 2,
      y: 0,
      distance: 1,
    });
    expect(closestSurface(circle, pose(0, 0), 2, 0)).toEqual({
      x: 1,
      y: 0,
      distance: 1,
    });
  });
});
