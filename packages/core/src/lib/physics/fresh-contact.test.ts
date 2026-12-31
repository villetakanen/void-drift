import { describe, expect, it } from "vitest";
import { sweepFreshContact } from "./fresh-contact";

const pose = (x: number, y: number, rotation = 0) => ({ x, y, rotation });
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
const circle = { radius: 1 };

describe("fresh contact", () => {
  it.each([
    [0.099, false],
    [0.1, true],
    [0.101, true],
  ])("detects a non-dyadic peak clearance of %s", (gap, fresh) => {
    const edge = 1 + gap;
    const compound = {
      radius: 5,
      pieces: [
        [
          [-4, -2],
          [-edge, -2],
          [-edge, 2],
          [-4, 2],
        ],
        [
          [edge, -2],
          [4, -2],
          [4, 2],
          [edge, 2],
        ],
      ],
    } as const;
    const fixed = pose(0, 0);
    const hit = sweepFreshContact(
      compound,
      fixed,
      fixed,
      circle,
      pose(-2.3, 0),
      pose(2, 0),
    );
    if (fresh) expect(hit?.t).toBeCloseTo((2.3 + gap) / 4.3, 4);
    else expect(hit).toBeUndefined();
  });
  it("ignores a convex scrape with less than 0.1 u clearance", () => {
    const fixed = pose(3.0002, 0);
    expect(
      sweepFreshContact(
        bar,
        pose(0, 0, -0.04),
        pose(0, 0, 0.04),
        circle,
        fixed,
        fixed,
      ),
    ).toBeUndefined();
  });
  it("finds a fresh contact as a circle slides across a rotating long edge", () => {
    const longBar = {
      radius: Math.hypot(100, 1),
      pieces: [
        [
          [-100, -1],
          [100, -1],
          [100, 1],
          [-100, 1],
        ],
      ],
    } as const;
    const angle = 0.002;
    const y = 1 + Math.cos(angle) + 90 * Math.sin(angle) - 0.01;
    const hit = sweepFreshContact(
      longBar,
      pose(0, 0, -angle),
      pose(0, 0, angle),
      circle,
      pose(-90, y),
      pose(90, y),
    );
    expect(hit?.t).toBeGreaterThan(0.5);
    expect(hit?.t).toBeLessThanOrEqual(1);
  });
  it("finds the next contact after a rotating body clears", () => {
    const fixed = pose(2.9, 0);
    const hit = sweepFreshContact(
      bar,
      pose(0, 0),
      pose(0, 0, Math.PI),
      circle,
      fixed,
      fixed,
    );
    expect(hit?.t).toBeGreaterThan(0.5);
    expect(hit?.t).toBeLessThan(1);
  });
  it("finds a fresh strike between compound pieces in either order", () => {
    const compound = {
      radius: 7,
      pieces: [
        bar.pieces[0],
        bar.pieces[0].map(([x, y]) => [x + 5, y] as const),
      ],
    };
    const small = { radius: 0.1 };
    const start = pose(0, 0),
      end = pose(-6, 0),
      fixed = pose(0, 0);
    const hit = sweepFreshContact(compound, start, end, small, fixed, fixed);
    const reversed = sweepFreshContact(
      small,
      fixed,
      fixed,
      compound,
      start,
      end,
    );
    expect(hit?.t).toBeCloseTo(2.9 / 6, 4);
    expect(reversed?.t).toBeCloseTo(2.9 / 6, 4);
  });
});
