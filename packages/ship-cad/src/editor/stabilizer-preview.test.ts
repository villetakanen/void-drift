import { describe, expect, it } from "vitest";
import { stabilizerPreview } from "./stabilizer-preview";

describe("stabilizer preview", () => {
  it("reinforces opposite-side fore and aft pairs, reversing outlets for right", () => {
    const pairs = [
      { x: 5, y: -10, aim: 90, side: 1 as const },
      { x: 5, y: 10, aim: 90, side: -1 as const },
    ];
    const left = stabilizerPreview(pairs, "left");
    const right = stabilizerPreview(pairs, "right");
    expect(left.turn).toBeCloseTo(20);
    expect(left.force.x).toBeCloseTo(0);
    expect(left.force.y).toBeCloseTo(0);
    expect(left.outlets.map((outlet) => outlet.side)).toEqual([-1, 1]);
    expect(right.outlets.map((outlet) => outlet.side)).toEqual([1, -1]);
    expect(right.turn).toBeCloseTo(-20);
  });
  it("selects no outlet when lever contributions cancel", () => {
    const pairs = [
      { x: 5, y: -10, aim: 90, side: 1 as const },
      { x: 5, y: 10, aim: 90, side: 1 as const },
    ];
    const result = stabilizerPreview(pairs, "left");
    expect(result.burn).toBe(0);
    expect(result.outlets.map((outlet) => outlet.side)).toEqual([0, 0]);
    expect(result.force).toEqual({ x: 0, y: 0 });
  });
  it("maps bowward exhaust to an aft force", () => {
    const result = stabilizerPreview([{ x: 4, y: 0, aim: 0, side: 1 }], "left");
    expect(result.groupLever).toBeCloseTo(-4);
    expect(result.outlets[0].exhaust.y).toBeCloseTo(-1);
    expect(result.force.y).toBeCloseTo(1);
  });
  it("retains partial translational cancellation and force opposite exhaust", () => {
    const result = stabilizerPreview(
      [{ x: 4, y: -10, aim: 45, side: 1 }],
      "left",
    );
    expect(result.force.x).toBeCloseTo(-result.outlets[0].exhaust.x);
    expect(result.force.y).toBeCloseTo(-result.outlets[0].exhaust.y);
    expect(Math.hypot(result.force.x, result.force.y)).toBeCloseTo(1);
  });
});
