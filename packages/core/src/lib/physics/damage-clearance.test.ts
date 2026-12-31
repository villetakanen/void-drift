import { describe, expect, it } from "vitest";
import type { CollisionBody } from "./collisions";
import { DamageClearanceTracker } from "./damage-clearance";

const pose = (x: number, rotation = 0) => ({ x, y: 0, rotation });
function path(from: number, to: number) {
  const body: CollisionBody = {
    id: String(from),
    kind: "dynamic",
    shape: { radius: 1 },
    start: pose(from),
    end: pose(to),
    vx: 0,
    vy: 0,
    spin: 0,
    mass: 1,
    inertia: 1,
  };
  return { body, from: body.start, to: body.end };
}

describe("DamageClearanceTracker", () => {
  it("accumulates resolved travel and rearms at exactly five", () => {
    const tracker = new DamageClearanceTracker();
    const a = path(0, 0),
      b = path(2, 4);
    expect(tracker.check("pair", a, b, 1)).toBe(false);
    b.from = pose(4);
    b.to = pose(7);
    expect(tracker.check("pair", a, b, 1)).toBe(true);
  });
  it("does not inspect the speculative remainder", () => {
    const tracker = new DamageClearanceTracker();
    expect(tracker.check("pair", path(0, 0), path(2, 12), 0.4)).toBe(false);
  });
  it("checks discontinuous poses again", () => {
    const tracker = new DamageClearanceTracker();
    const a = path(0, 0),
      b = path(2, 2);
    expect(tracker.check("pair", a, b, 1)).toBe(false);
    b.from = pose(7);
    b.to = pose(7);
    expect(tracker.check("pair", a, b, 0)).toBe(true);
  });
  it("finds clearance between endpoints during rotation", () => {
    const tracker = new DamageClearanceTracker();
    const a = path(0, 0),
      b = path(8, 8);
    a.body.shape = {
      radius: 5,
      pieces: [
        [
          [-5, -0.5],
          [5, -0.5],
          [5, 0.5],
          [-5, 0.5],
        ],
      ],
    };
    a.to = pose(0, Math.PI);
    expect(tracker.check("pair", a, b, 1)).toBe(true);
  });
});
